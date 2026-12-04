---
paths:
  - ".github/**"
  - ".vscode/**"
  - "firmware/**"
  - "tools/**"
---

# Build fragments, CI and VS Code

Fragments appended to `SDKCONFIG_DEFAULTS` select what a build trades; the figures are in
[docs/runtime-performance.md](../../docs/runtime-performance.md), ADR 0027 and ADR 0032:

| Fragment | Selects | What it changes |
| --- | --- | --- |
| `sdkconfig.defaults.debug` | `CONFIG_PITRIG_DEBUG` | observation only — `@PR:DIAG` and the overlay — never product behaviour (ADR 0028) |
| `sdkconfig.defaults.render-partial` | `PITRIG_DISPLAY_RENDER_PARTIAL`, P4 | the fastest mode, accepting the seam; `CONFIG_PITRIG_DISPLAY_RENDER_FULL_STRIPS`, the tear-free strip mode, is the default |
| `sdkconfig.defaults.color-24bit` | `CONFIG_PITRIG_DISPLAY_COLOR_24BIT`, P4 | RGB888 end to end; the render strips move to external RAM |
| `sdkconfig.defaults.vsync-lock` | `CONFIG_PITRIG_DISPLAY_VSYNC_LOCK`, P4 | frames scheduled from the telemetry burst (ADR 0032); off by default |
| `sdkconfig.defaults.uncapped` | `CONFIG_PITRIG_DISPLAY_UNCAPPED`, P4 | no pacing hold; a measurement option, not a shipping one |
| `sdkconfig.defaults.jit` | `CONFIG_PITRIG_DISPLAY_JIT`, P4 | the experiment vsync-lock superseded, kept for comparison |
| `sdkconfig.defaults.jtag-fallback` | `CONFIG_PITRIG_USB_SERIAL_JTAG_FALLBACK`, P4 | the link moves to the USB-Serial-JTAG port when native USB has no host (ADR 0029); for a board without its native connector, never a release |

**CI** ([.github/workflows/build.yml](../../.github/workflows/build.yml)) runs on a push to `release` and
on demand: `checks` (`check_pinned_dependencies.py` before anything is installed, the six
generators with `--check`, `check_debug_isolation.py --check`, the configurator's typecheck and
lint), `simhub-plugin` (the Release DLL built on `windows-latest` against
a SimHub pinned by digest, and checked for the development build's `*.Debug.cs` types),
`configurator` (electron-builder on Windows only; macOS is built locally with `pnpm run package`; the
installer carries the DLL and copies it into SimHub through `configurator/installer/simhub-plugin.nsh`),
`firmware` (four boards in `espressif/idf:v6.0.2`, pinned by digest), then a **draft** release with the installers, the
Windows `latest.yml` and blockmap the configurator updates itself from (ADR 0037), the DLL and
four OTA images, its notes written by `tools/release_notes.py` from the files actually built
and the version's `CHANGELOG.md` entry. Packages are checked for debug traces (an `app.asar` grep);
nothing is signed. Actions are pinned by commit
SHA and tool versions are exact (ADR 0042); the token only reads, except in the release job.

**VS Code** ([.vscode/tasks.json](../../.vscode/tasks.json)) carries eleven `Pitrig: Build …` tasks,
`Pitrig: Build All Firmware` (sequential, esp32s3 first), `Pitrig: Flash` / `Monitor` /
`Flash and Monitor` over a picked build directory, `Pitrig: Check Generated Contracts` and
`Regenerate Contracts`, and `Configurator: …` / `Debugger: …` for both Electron applications; there
is deliberately no default build task. The port is chosen, not
typed: `tools/pick-serial-port.py` lists the ports present, stars the flashable one, offers `auto`,
and `PITRIG_PORT` overrides the prompt.
