<p align="center">
  <img src="assets/branding/app-icon-card.svg" alt="" width="88" height="88">
</p>

<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/branding/wordmark.svg">
    <img src="assets/branding/wordmark-light.svg" alt="Pitrig" width="300">
  </picture>
</h1>

<p align="center">
  <b><a href="https://www.pitrig.com/flash">Flash a board</a></b> ·
  <b><a href="https://www.pitrig.com/download">Download the configurator</a></b> ·
  <b><a href="https://www.pitrig.com/docs">Guides</a></b> ·
  <b><a href="https://discord.gg/er2VUvXr4M">Discord</a></b>
</p>

Turn an off-the-shelf ESP32 board into a sim racing dashboard. Flash it from your
browser, lay the screen out by dragging widgets, and feed it live telemetry from
SimHub. No compiler, no soldering, no code.

Boards with a screen start at around $9. Everything here is open source.

Status: early development. The four boards below work end to end. Buttons on your
wheel, button box or keyboard control the board through SimHub, and the two
buttons on the T-Display-S3 work without it. Buttons and encoders you wire to a
board yourself are not implemented yet. What changed between versions, and what
an update costs a board that already holds a configuration, is in
[CHANGELOG.md](CHANGELOG.md).

## Quick start

**1. Flash the board.** Plug it in with a USB data cable, then use **Install
Pitrig…** on the configurator's Firmware page (step 2 installs it), or open the
[web flasher](https://www.pitrig.com/flash) in Chrome, Edge, Brave or Opera. Pick
your board and press install. Each image carries one board identity,
so flash the one that matches the hardware in front of you. A first flash erases
whatever is already on the board.

**2. Design the dashboard.** Install the configurator, connect the board over the
same cable, and start from one of the five bundled dashboards or an empty
screen. Drag widgets, bind them to telemetry, preview the result, and save to the
board. Releases carry the configurator for Windows only;
on macOS, build it with `pnpm run package`.

**3. Connect SimHub.** On Windows the configurator's installer adds the Pitrig
plugin to SimHub: restart SimHub, enable Pitrig telemetry when it asks, and
start the game. The plugin finds the boards and feeds them; the configurator can
stay open, because it takes over only the board you edit and passes its telemetry
on.

## Supported boards

| Board | Screen | Touch | Chip | Free GPIOs |
| --- | --- | --- | --- | --- |
| LilyGO T-Display-S3 | 1.9" · 320 × 170 | no | ESP32-S3 | 10 |
| Guition ESP32-4848S040 | 4" square · 480 × 480 | yes | ESP32-S3 | 5 |
| Guition JC1060P470C | 7" wide · 1024 × 600 | yes | ESP32-P4 | 11 |
| Espressif ESP32-S3-DevKitC-1 | none | — | ESP32-S3 | 16 |

The DevKitC-1 has no display and carries no dashboard; it is for LED strips,
matrices and bring-up work. The 4848S040 talks at 460800 baud because its CH340
bridge does not hold 921600 — the plugin learns the board and its rate the
first time the configurator connects to it.

## What it can show

- **Widgets** — text, arcs, bars, indicator strips, graphs, images, tables, a
  track map and shaped containers, composed freely on the screen.
- **337 telemetry fields** from SimHub: RPM, speed, gear, deltas, fuel, tyres,
  flags, session state and the rest of the catalogue, with damage, weather,
  electronics, energy and penalties read per game for ACC, AC, iRacing and LMU,
  and the fields AC EVO sends.
- **Conditional styling** — colour ramps, gradients, visibility and blink driven
  by the values themselves, so a readout goes red on its own.
- **Multiple screens** with swipe navigation on the touch boards, and slots that
  switch what an area shows.
- **PC buttons** — a button on the wheel, a button box or the keyboard, read by
  SimHub, changes screens and pages, dims the display or turns the LEDs off, and
  a game event can bring a screen forward.
- **Addressable LEDs** — WS2812B and SK6812 strips and matrices, with layered
  effects and artwork drawn in the configurator.
- **Lap timer** and value smoothing, which keeps needles moving between
  telemetry packets.
- **Your own fonts and images**, packed for the board when you save, and shared
  with a dashboard as one file that opens on another PC as it was.

Updates arrive over the air: the configurator uploads new firmware over the same
cable, and applying a configuration does not restart the board.

## Documentation

Guides for using Pitrig live on [the site](https://www.pitrig.com/docs):
flashing, the configurator, and connecting SimHub.

Reference material lives here:
[device configuration](docs/device-configuration.md),
[dashboard widgets](docs/dashboard-widgets.md),
[control protocol](docs/control-protocol.md),
[SimHub telemetry](docs/simhub-custom-serial.md), the
[SimHub plugin](docs/simhub-plugin.md) and the
[telemetry catalogue](docs/telemetry-catalog.md).

## Build from source

The firmware is ESP-IDF and C++20; the configurator is Electron, React and
TypeScript.

```sh
source tools/idf-env.sh firmware/build-t-display
cd firmware
idf.py -B build-t-display \
  -DIDF_TARGET=esp32s3 \
  -DSDKCONFIG=sdkconfig.generated.t-display \
  -DSDKCONFIG_DEFAULTS="sdkconfig.defaults;sdkconfig.defaults.t-display-s3" \
  build
```

```sh
cd configurator
pnpm install
pnpm run dev
```

[CLAUDE.md](CLAUDE.md) carries the build command for every board, the generated
contracts and the checks; [AGENTS.md](AGENTS.md) is the working agreement and
[docs/architecture.md](docs/architecture.md) explains the layering. Design
decisions are recorded in [docs/adr/](docs/adr).

`pnpm run dev:debug` starts a separate debug application from the same package —
serial console, telemetry bench, firmware upload and raw document editing.

## Contact

Questions, bug reports and hardware requests: [contact.pitrig@gmail.com](mailto:contact.pitrig@gmail.com).
Chat with other Pitrig users and ask quick questions on [Discord](https://discord.gg/er2VUvXr4M).

## Licence

Copyright (c) 2026 Illia Lukashchuk

The firmware, the configurator and the tooling are licensed under the **GNU General Public License,
version 3 or later** — see [LICENSE](LICENSE). A device that ships a modified Pitrig firmware has to
publish those modifications and leave the board reflashable.

The interfaces a device speaks are licensed under the **Apache License 2.0** instead, so that anyone
may implement a compatible client, tool or firmware without adopting a copyleft licence — see
[LICENSE-APACHE](LICENSE-APACHE). That covers:

| Path | What it defines |
| --- | --- |
| [configuration/](configuration) | The configuration schema every document is validated against |
| [telemetry/](telemetry) | The telemetry catalogue and the SimHub property mappings |
| [simhub/](simhub) | The SimHub plugin |
| [docs/](docs) | The control protocol, the schema reference and the architecture records |

Pitrig is a name, not just code: the licences above cover the source, not the brand. What may be
done with the name and the logo is in [TRADEMARK.md](TRADEMARK.md).

## Contributing

[CONTRIBUTING.md](CONTRIBUTING.md) has what to read first, how to check a change and how to send it.
Every commit needs a sign-off certifying the [Contributor Licence Agreement](CLA.md).
