# Firmware updates over serial

A Pitrig board carries two application partitions and runs one of them. A new
image is uploaded into the other over the same serial link that carries
telemetry and configuration, and takes over at the next restart. If it cannot
finish starting up, the bootloader returns to the slot it came from.

The decisions behind this are in
[ADR 0022](adr/0022-over-the-air-firmware-updates.md).

## Partition layout

| Name | Type | Offset | Size |
| --- | --- | ---: | ---: |
| `nvs` | data, nvs | `0x9000` | 16 KiB |
| `otadata` | data, ota | `0xD000` | 8 KiB |
| `phy_init` | data, phy | `0xF000` | 4 KiB |
| `ota_0` | app | `0x10000` | 2.5 MiB |
| `ota_1` | app | `0x290000` | 2.5 MiB |
| `pitrig_cfg` | data, nvs | `0x510000` | 512 KiB |
| `font_assets` | data, `0x40` | `0x590000` | 3 MiB |
| `image_assets` | data, `0x41` | `0x890000` | 7 MiB |
| `coredump` | data, coredump | `0xF90000` | 64 KiB |
| `reserve` | data, `0x45` | `0xFA0000` | 384 KiB |

The table ends at `0x1000000`: the whole 16 MiB part is allocated, and none of
it is left as an unnamed tail. That is deliberate. A partition table is the one
thing no update can deliver — an image travels over serial, a table travels
over a cable and takes a full erase with it — so space that is not a partition
today is space no board in the field can ever be given. `coredump` and
`reserve` are therefore declared and left empty: nothing here writes to either,
and a later firmware update can start using them without anyone opening a case.
`coredump` waits for `CONFIG_ESP_COREDUMP_ENABLE_TO_FLASH`, `reserve` for
whatever the next uploaded asset kind turns out to be.

Each asset partition holds one package and accepts one up to its full size: 3
MiB of fonts, 7 MiB of images. An update erases only what the arriving package
occupies rather than the whole store, because the two sizes are rarely close —
image pixels are deflated, and a dashboard's worth of them is usually a few
hundred kilobytes against seven megabytes of partition.

There is no `factory` partition: a board whose two slots are both unusable is
recovered over USB, with **Install Pitrig** in the configurator or `idf.py flash`.

**Installing this table is a full erase.** Every data partition moved from
where it was before, so the stored configuration, the font package and the
image package are all discarded. Erase and flash, then re-save the
configuration and re-upload the assets; the configurator's **Install Pitrig**
erases and flashes the same way from the release
([ADR 0045](adr/0045-first-install-from-the-configurator.md)):

```bash
idf.py -B build-t-display -p <port> erase-flash flash monitor
```

## Rollback

Builds select `CONFIG_BOOTLOADER_APP_ROLLBACK_ENABLE`. An image installed over
serial boots in `ESP_OTA_IMG_PENDING_VERIFY`, and `core` clears that state as
soon as the serial link is up — which, since [ADR
0025](adr/0025-startup-order-and-safe-mode.md), is before the display and before
anything is composed. An image that resets before reaching that point is rolled
back to the previous slot by the bootloader.

What an image has to prove is that it can be talked to. Past that line a broken
dashboard is repairable by replacing it and a broken image by uploading another;
short of it, only the bootloader can help. A board that falls back to safe mode
still clears the state, because safe mode is reached over a link that answers.

Validity deliberately does not wait for a host to say anything. `transport->
start()` installs a driver and creates a read task; neither UART nor USB CDC has
a host to wait for, and a board powered from a charger with no PC attached
passes the phase in milliseconds. Requiring an actual host would mean a board on
a desk never confirms its image and every reset rolls a working one back.

`@PR:FW:INFO` reports `pending_verify=1` for the window in which this matters,
which on a healthy board is the few milliseconds before the link comes up.

## Package layout

The application image travels inside the same 32-byte header the font and image
packages use, followed by one manifest entry naming the board.

| Offset | Size | Field |
| ---: | ---: | --- |
| `0x0000` | 32 | Header |
| `0x0020` | 2 | Manifest entry: `BoardId`, little endian |
| following | until `0x0040` | Reserved; ignored by version 1 |
| `0x0040` | variable | The application image, byte for byte as built |

### Header

| Offset | Type | Field | Rule |
| ---: | --- | --- | --- |
| 0 | `u32` | magic | bytes `SCFW` |
| 4 | `u16` | format version | `1` |
| 6 | `u16` | header size | `32` |
| 8 | `u32` | reserved | zero |
| 12 | `u16` | entry count | `1` |
| 14 | `u16` | reserved | zero |
| 16 | `u32` | payload size | exact package size, `0x40` plus the image |
| 20 | `u32` | manifest CRC | bytes `[0x20, 0x22)` |
| 24 | `u32` | payload CRC | bytes `[0x40, payload_size)` |
| 28 | `u32` | header CRC | bytes `[0, 28)` |

The manifest entry exists because ESP-IDF cannot make this check. It refuses an
image built for another chip, but the T-Display-S3 and the Guition
ESP32-4848S040 are both ESP32-S3, and an image swapped between them boots with
the wrong display driver. Firmware validates the whole header before it opens
the OTA write handle, and the configurator writes the entry only when the
image's own factory configuration, the `{"board":"<id>"}` literal of every
build, names the connected board and no other, so an image for the wrong board
never reaches flash. CI fails a build whose image does not name exactly its own
board.

The image itself is the `pitrig.bin` a build produces. Nothing is stripped from
it and nothing is added inside it.

## Serial upload protocol

The frames are the `SCF1` frames described in
[Font asset storage](font-assets.md); only the command namespace differs.
Firmware, fonts and images share one binary session, so whichever kind claims
the stream first owns it and the others are answered `busy`.

The host can query firmware state without starting an upload:

```text
@PR:FW:INFO
@PR:OK:FW:INFO:storage=1,running=ota_0,target=ota_1,version=1.0.0,pending_verify=0,reboot_required=0
```

`storage` reports whether a second slot exists to update into. `running` and
`target` name the partition in use and the one the next upload lands in.
`version` is the running image's version string, which comes from `firmware/version.txt` through
ESP-IDF's `PROJECT_VER`; with no such file it is whatever `git describe` returns, which is a bare
commit id. `pending_verify` is set while
the running image still has to be confirmed. `reboot_required` is set after a
successful commit until restart.

`@PR:FW:CLEAR` is rejected with `invalid_state`. The only images on the device
are the one running and the one it would fall back to, and neither can be
erased on request.

The host starts a session with the complete package size, including the header:

```text
@PR:FW:BEGIN:size=<bytes>
@PR:OK:FW:READY:max_chunk=4096
```

Unlike the asset kinds, nothing is erased at `BEGIN`. The write handle is opened
only once the first 64 bytes have arrived and the header has named this board;
until then a rejected package costs nothing. Frames, acknowledgements, commit
and cancel are identical to the font upload:

```text
@PR:OK:FW:ACK:sequence=<n>,received=<bytes>
@PR:OK:FW:COMMITTED:reboot_required=1
```

The commit verifies the payload CRC, ends the OTA write and selects the target
partition as the boot partition. `@PR:REBOOT` then starts the new image.

## Configurator

The **Firmware** page shows the board's firmware version and, when the release
of the configurator's own version carries newer firmware for that board, one
**Update to …** button and what changes. **Install from a file** takes a
`pitrig.bin`, refuses one built for another board, wraps it for the connected
board and installs it; it stays folded.
Firmware built before this partition layout answers `unknown_command`, and a
board without a second slot reports `storage=0`; neither can update itself over
serial, so for both the page offers **Install Pitrig**, the cable install of
[ADR 0045](adr/0045-first-install-from-the-configurator.md), which also serves a
board still on its factory firmware when nothing is connected. The running and
target slots are on the Info page.

`Update board` is one sequence in the main process: read the three documents
back, keep a copy of the ones the board stores in the configurations library,
upload, restart, and once the board answers from the other slot write back each
stored document it no longer holds — after a schema change all of them, because
a record written for another schema version is ignored. The write-back is an
ordinary [save](device-configuration.md#saving-to-the-board) of that copy, never
of the draft, and skips the font package while the board still holds every
family the dashboard names. A last read compares the board with the copy. A
board that answers from its old slot rolled back with its configuration intact;
one that already owes a restart for an installed image runs the same sequence
without the upload. **Update to …** first fetches `pitrig-<board>.bin` from the
release of the configurator's own version and checks it against the size and
SHA-256 the release lists ([ADR 0037](adr/0037-update-channel.md)).