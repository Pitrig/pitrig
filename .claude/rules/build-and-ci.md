---
paths:
  - ".github/**"
  - ".vscode/**"
  - "firmware/**"
  - "tools/**"
---

# Firmware builds, build fragments, CI and VS Code

Firmware is ESP-IDF and C++20. Source the environment with `source tools/idf-env.sh firmware/build-x`
from the root or `cd firmware && source ../tools/idf-env.sh build-x`: the argument is a **path from
the current directory**, and a bare name from the root returns 1 and prints both forms. The script
takes the Python virtualenv that build directory was configured with, because a mismatched
interpreter makes `idf.py` refuse to build and suggest `fullclean`, which throws the build away. It
prefers `~/.espressif/v6.0.2`, the version CI builds with, and warns when it uses another.
Plain `source <idf-path>/export.sh` is enough for a build directory that does not exist yet.

Run from `firmware/`. Each board is a build directory plus a generated sdkconfig; always pass both
`-DSDKCONFIG` and `-DSDKCONFIG_DEFAULTS` so board defaults are not lost. ESP-IDF applies
`sdkconfig.defaults.<IDF_TARGET>` on its own.

```bash
cd firmware && idf.py -B build-t-display -DIDF_TARGET=esp32s3 -DSDKCONFIG=sdkconfig.generated.t-display -DSDKCONFIG_DEFAULTS="sdkconfig.defaults;sdkconfig.defaults.t-display-s3" build
cd firmware && idf.py -B build-guition -DIDF_TARGET=esp32s3 -DSDKCONFIG=sdkconfig.generated.guition -DSDKCONFIG_DEFAULTS="sdkconfig.defaults;sdkconfig.defaults.guition-esp32-4848s040" build
cd firmware && idf.py -B build-jc1060p470c -DIDF_TARGET=esp32p4 -DSDKCONFIG=sdkconfig.generated.jc1060p470c -DSDKCONFIG_DEFAULTS="sdkconfig.defaults;sdkconfig.defaults.guition-jc1060p470c" build
cd firmware && idf.py -B build-devkit -DIDF_TARGET=esp32s3 -DSDKCONFIG=sdkconfig.generated.devkit -DSDKCONFIG_DEFAULTS="sdkconfig.defaults;sdkconfig.defaults.esp32s3-devkit" build
```

Flash and monitor use the same `-B` build directory: `idf.py -B build-t-display -p <port> flash monitor`.
Switching boards switches `IDF_TARGET`; `esp32p4` uses `dependencies.lock.esp32p4`. A clean checkout
runs `reconfigure` **twice** before `build`, because the vendored `esp_lvgl_port` is patched during
configure, after ESP-IDF has collected requirements. The DevKitC-1 has no display and drives four
LED outputs like every other board.

`configurator/package.json` versions the desktop application and names the release tag;
`firmware/version.txt` is the board's own, read into `PROJECT_VER` and reported by `@PR:INFO` and
the OTA status. `tools/release.py prepare X.Y.Z` raises both, the plugin's `<Version>` and the bug
report form together, and records what the release sends (CONTRIBUTING.md, Releasing). A release that
keeps the last one's firmware version may not change `firmware/` (its `tests` aside) or the firmware
container of `build.yml`: `tools/release.py check` compares both with that release's tag.

`check_debug_isolation.py --check` records the lines production firmware keeps behind `#if
PITRIG_DEBUG` hooks and fails when the set changes; run it without `--check` to accept a deliberate change (ADR 0028).
`check_pinned_dependencies.py` fails on a dependency, action, image or tool version not pinned to
one exact version, on a `-latest` runner or a workflow `_COMMIT` that is no full SHA, on a lock file
component no `idf_component.yml` pins, and on a pnpm workspace without the seven-day and trust rules
(ADR 0042). `check_code_rules.py` fails on a comment or a file over 300 lines in any tracked or new
C, C++, C#, TypeScript, JavaScript, Python, shell, CMake, CSS or HTML file; it knows a generator
output by its banner and vendored code by an SPDX or copyright comment in its first five lines.
`check_copies.py` fails when a hand copy of the board list (the schema's `BoardId`, the CI matrix,
Kconfig and the board's sdkconfig fragment, `memory_budget.json`, the VS Code tasks,
`release_notes.py`, the changelog scopes, the bug report form, `first-install.ts`, `DISPLAY_BOARDS`), a board's facts in
`BOARD_PROFILES` and `transport.ts` against `board_registry.cpp` and its drivers, an asset limit or
format version, a number transform limit, or the order of the firmware's time formats against the
schema's `TimeFormat`, the configurator's hand-written colour defaults against the schema, or the
ESP-IDF version of `tools/idf-env.sh` against the firmware container differs, or when it cannot read
one. `check_doc_links.py` fails on a relative markdown link to a missing file or heading.
`check_changelog.py` reads `CHANGELOG.md` with the configurator build's own reader, so it needs
`node_modules`.
`tools/check_all.py` runs every check above with the generators and the configurator's
typecheck, lint and tests, fails when
`tools/contract_paths.json` names a path that is gone, and notes, since the newest release whose tag
is in the checkout (`tools/previous_release.py`), the contract files changed, what
`tools/compatibility_report.py` finds changed in the schema, the catalog and the protocol, and the
`feat` or `fix` commits without a changelog line. The tests in `configurator/tests/` load that
release's `src/main` and `src/shared` from its tag beside the current code, or those of a tag from
v0.6.0 on that `PITRIG_PREVIOUS_RELEASE` names: its templates and the files it saves from them must
open here unchanged, its telemetry fields must stay, converted or retired, and while a save to its
boards is allowed it must open what this release saves or call it newer. Beside the templates they
take `configurator/tests/configurations/`: template documents for four boards with LED outputs, PC
buttons, the link and rare widget fields set in ways no template carries. A release whose tag
lacks that folder opens it as the commit that first added it holds it (this release's copy before
that commit), and leaves out with a diagnostic a file it cannot open or save. A new `modules` or
`protocol` property gets a value other than its default in a new file there, so the last release
still reads the others whole and every mix reads it. They also build
`services/configuration` of both releases for the computer, each with the
`firmware/tests/configuration_reader` its tree carries (this one for a release without it), and give
it the bytes a save sends (`applyBoardTransportDefaults`, then `prepareDeviceConfigurationJson`)
from both releases' templates, in a save's order, on the board facts of each release's
`BOARD_PROFILES`, the configurator's copy, leaving out a board either release lacks. This firmware
must take all of this release's, and all the last release stored, in start order, unless it no
longer reads that record schema, when Update board saves them again; this configurator must read
back what the last one stored, with the values the last one reads, and save it again as Update board
does. The last firmware may refuse what this release saves, since the configurator asks it first,
and the last configurator may call it newer: the test then passes and writes a note to the file
`PITRIG_TEST_NOTES` names, which `check_all.py` prints for the first line of the release's
`CHANGELOG.md` entry; any other error fails. The reader checks that a document is taken, not what
the board shows, and starts a board from an empty configuration, not its factory documents;
`stored-conversion.ts` reads a record without `fromBoardDocument` and saves it without the transport
defaults, so the Update board test only comes close to it; and as only the last release is compared,
`check_all.py` names, when the contract changed, older releases that stored the same schema, to run
again with `PITRIG_PREVIOUS_RELEASE`. A suite skipped locally is a note too. That part needs CMake,
a C and a C++ compiler and the firmware's cJSON, which the checks job fetches at `CJSON_COMMIT` and
checks against `CJSON_C_SHA256` and `CJSON_H_SHA256`; the test checks its cJSON against the same
digests and the firmware's `espressif/cjson` against `CJSON_COMPONENT`, so a new cJSON moves all
four. `validation-parity.test.js` gives the same reader of this release thousands of changes to a
template, a test configuration, or one widget of either alone on its screen or shared layer without
the controls (kept only when both sides take it). `parity-mutations.js` makes them from the schema,
one value each: numbers at and past their bounds, texts at and past their capacity, every enum
value, colour forms, arrays empty, full and one past, ids duplicated, keys removed. It reaches only
the fields some file holds, and a note names the schema fields none holds. `parity-cases.js` adds
changes of more than one value by hand: padding with no interior, groups in groups, UART pins, an id
renamed under its reference, one id in two widget lists. The board must take what this configurator
saves, this configurator must open what the board takes, and what it saves must come back
unchanged. A configurator that refuses what the board takes is only a diagnostic (ADR 0013).
`simhub/tests/` replays plugin calculations a release had to fix: `dotnet run --project
simhub/tests` compiles the plugin's `Telemetry` and `Generated` code, with the few files they need,
against hand-written stand-ins for the SimHub types in `Stubs/` (not checked against SimHub's own),
and drives it frame by frame through `Simulation/Race.cs`, cars at fixed lap times. A scenario names
the release of its fix and must fail on the plugin code before that fix. `check_all.py` runs it and
notes it as skipped without the .NET SDK; the `checks` job installs the SDK at `DOTNET_VERSION` alone
in a directory of its own, since `dotnet` runs the newest SDK beside it.
`dashboard-composition.test.js` builds `firmware/tests/dashboard_composition` for each display board
of the `firmware` job's matrix, kept in `configurator/node_modules/.cache/pitrig-composition`. Every
template and test configuration is saved to its board as a save sends it, with the font and image
packages the configurator builds, started, fed every bound field unavailable, zero, a usual and a
large value, shown on every screen, then given live the dashboard of each other file for that board
whose faces and images it already holds. A file with two screens or more then takes its own
dashboard set to slide and without its controls, and, in a screen change away from the first screen
and in one back to it, each while the change waits for its animation (the composer holds LVGL's
animation timer back) and 150 ms into it, the same with `smoothing` changed: the board must build
its screens again, not update them, and leave no screen change pointing at a released screen. An
answer other than `ok`, an LVGL assert or a crash fails it. `composition-cases.js` adds indicators
around the limit of their lamps, which the draft check and the board must judge alike, and
dashboards that do not compose at start, after which the next apply must build everything. LVGL's
clock moves 5 ms a frame, so the
outcome does not depend on the computer's speed; memory is not limited, the LEDs are not driven and
the startup screen leaves without its two-second minimum. The last release's templates, as its
configurator saves them, must start too, on this release's board facts. A face a
template downloads from Google Fonts is composed with `roboto_bold`'s, with a note. It needs Git
and LVGL in `firmware/managed_components/lvgl__lvgl`: the checks job fetches the commit
`LVGL_COMMIT`, which the registry's `lvgl/lvgl` at `LVGL_COMPONENT` was built from, and the test
checks both against the firmware's.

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
on demand: `checks` (`check_pinned_dependencies.py` before Node and the configurator's packages are
installed, then `tools/check_all.py`, with `--release` on `release` so that `tools/release.py check`
stops a release with unmatched versions, an undated changelog heading or an unrecorded wire id or
schema), `simhub-plugin` (the Release DLL built on `windows-2025` against
a SimHub pinned by digest, and checked for the development build's `*.Debug.cs` types),
`configurator` (electron-builder on Windows only; macOS is built locally with `pnpm run package`; the
installer carries the DLL and copies it into SimHub through `configurator/installer/simhub-plugin.nsh`),
`firmware` (four boards in `espressif/idf:v6.0.2`, pinned by digest, each image checked by
`check_memory_budget.py`), then a **draft** release with the installers, the Windows `latest.yml`
and blockmap the configurator updates itself from (ADR 0037), the DLL, four OTA images and a
`firmware-<board>.tar.gz` archive per board (ADR 0045), its notes written by
`tools/release_notes.py` from the files actually built
and the version's `CHANGELOG.md` entry. Packages are checked for debug traces (an `app.asar` grep);
nothing is signed. Actions are pinned by commit
SHA, runners by image version, and tool versions, Python's among them, are exact (ADR 0042); the
token only reads, except in the release job. Each package carries `LICENSE` and the licence texts of
the third-party code in it, collected while it is built and never checked in:
`electron.vite.notices.ts` takes the packages Vite bundles, not the ones kept whole in the asar, and `tools/firmware_notices.py` the components `pitrig.map` shows as linked and every `LICENSE.txt` inside our own, which stands beside a third-party file such as the embedded font. Both
fail on code without a licence file.

**VS Code** ([.vscode/tasks.json](../../.vscode/tasks.json)) carries eleven `Pitrig: Build …` tasks,
`Pitrig: Build All Firmware` (sequential, esp32s3 first), `Pitrig: Flash` / `Monitor` /
`Flash and Monitor` over a picked build directory, `Pitrig: Check All` (`tools/check_all.py`) and
`Pitrig: Regenerate Contracts` (`python3 -m tools.codegen`), and `Configurator: …` / `Debugger: …`
for both Electron applications; there is deliberately no default build task. The port is chosen, not
typed, because macOS names a `usbmodem` port by the USB socket it is in: `tools/pick-serial-port.py`
lists the ports present, stars the flashable one, offers `auto`, and `PITRIG_PORT` overrides the
prompt.
