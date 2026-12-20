# ADR 0009: Persistent Runtime Configuration

Status: Accepted; the document shape it introduced is superseded by ADR 0013,
its reboot-only application rule by ADR 0016, and its single-document
two-slot storage by ADR 0024 — which stores one record per configuration
document and drops the alternating pair, NVS already leaving the previous blob
readable through a torn write. What remains in force is the record format
itself, the storage partition, the external-RAM arena, and the fact that the
payload is bounded — the bound itself lives in the schema rather than here, and
is now one bound per document. Font references are defined by ADR 0010.

## Context

Pitrig needs configuration that survives restart, can be managed by the
desktop configurator, and cannot make a device permanently unbootable after an
interrupted write. Runtime storage must remain bounded and isolated from
unrelated NVS users.

The original format stored a complete expanded snapshot, and a sparse file was
expanded through a board profile before it was stored — so a board-only file
silently enabled modules and widgets. That behavior is incompatible with a
configurator-first workflow where omitted components must remain absent and a
freshly flashed device must show an empty screen.

## Decision

Keep the immutable hardware board identity in the firmware build. The factory
user configuration contains only the matching board identifier. It enables no
user-configured hardware devices, modules, or widgets. Hardware declared as
built into the board remains enabled according to the immutable board-registry
mapping; in particular, a board-provided display is initialized by default.

Persist a bounded sparse JSON document:

- the public authoring document is also the public transport payload;
- property names and nesting are defined by the JSON contract (ADR 0013);
- the board identifier is mandatory;
- the configurable hardware-device list is optional and may be empty;
- optional sections and fields remain absent when omitted;
- unknown or duplicate properties, malformed JSON, excessive payloads, and
  invalid values are rejected by firmware.

The line-oriented control protocol transfers compact JSON directly, without a
secondary TLV or hexadecimal representation. Missing properties remain
missing instead of being expanded through a board profile.

Keep the desktop configurator's sparse authoring draft independent from a
device session. A disconnect does not clear it, and connecting a board
does not replace an existing local draft. The draft's `board` selects the
configurator's immutable local board profile for offline preview and editing.
Loading from the connected board is an explicit replacement operation. Saving
to a board requires matching board identities.

Allow the configurator to create a board-only local draft and import or export
the same public JSON through desktop file dialogs. File import checks
the supported board, bounded schema shape, and compact firmware payload limit.
Local files introduce no project-only properties into the device payload.

Persist the exact validated sparse payload through `IConfigurationStorage`,
one record per configuration document under its own key in the `pitrig_cfg`
NVS partition (ADR 0024). Every internal record contains magic, record and
schema versions, payload size, generation, and CRC32. A save writes the record,
then reads it back and verifies it. These record headers remain private
firmware details.

Bound the compact JSON payload at `kMaximumPayloadSize`, which the generated
configuration contract defines. Size the dedicated `pitrig_cfg` NVS partition at
1 MiB (`0x100000`). Two full-size records, the copy NVS keeps while it rewrites
one, and NVS's own page metadata fit in a quarter of that; the rest was headroom
for storing several configurations rather than one. ADR 0022 later cut it to 512
KiB (`0x80000`), when the three documents of ADR 0024 came to 66 KiB and half
the partition bought the same headroom, and gave the other half to flash a board
can be given assets in. Since the `modules` bound of ADR 0030 the three
documents come to 225 KiB at their bounds, and replacing the dashboard at its
bound needs 417 KiB while NVS keeps the old copy, so the partition holds one
configuration at its bounds, not several.

The partition was 256 KiB at `0x210000` until ADR 0022 rebuilt the table around
two application slots. Growing it moves everything after it, so installing
either change is one full erase: configuration, fonts and images are all
re-uploaded afterwards.

Parse the sparse JSON into a concrete bounded runtime configuration during
startup and before accepting a replacement. JSON parsing is confined to the
configuration control/startup path; periodic runtime paths continue to use
fixed-size typed structures. Missing properties of a present component use
defaults owned by that component. A missing user-configured hardware device,
module, or widget is not created. Board-provided hardware is composed from the
immutable board-registry mapping independently of this optional list. A missing
telemetry transport uses the immutable board default.

Place the firmware-lifetime payload, NVS record, asynchronous control, and
control-line workspaces in one platform-owned external-RAM allocation. Allocate
that bounded arena once during startup and pass non-owning spans into the
platform-independent services. Keep the bounded telemetry line buffer in
internal RAM; the communication router switches to the external control-line
workspace only after recognizing the `@PR:` prefix.

A record of an unsupported schema version is not migrated: startup uses the
board's factory values for that document.

## Consequences

- A clean flash or reset initializes the board-provided display with no
  configured dashboard content and no additional configured hardware devices.
- Board compatibility remains enforceable even when every optional section is
  absent.
- Hardware composition remains configuration-driven for supported peripherals;
  an empty hardware list is valid and does not disable immutable board
  capabilities.
- Omitted components do not reappear through hidden profile inheritance.
- Public JSON and private NVS record framing remain separate contracts.
- Offline authoring, JSON file exchange, and device persistence use the same
  sparse document.
- Connecting or disconnecting hardware cannot silently discard a local draft.
- A local draft for one board cannot be written to a different board.
- An interrupted write leaves the previous record readable, because NVS writes
  a new blob before it retires the old one; a corrupt record fails its CRC32
  and that document starts from its factory values.
- Storage, protocol, and runtime containers remain bounded and deterministic.
- Large configuration workspaces do not consume internal RAM, while normal
  telemetry ingestion remains on the internal-memory hot path.
- Adding or changing public fields requires a documented schema change shared
  by firmware and configurator.
