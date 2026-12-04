# CLAUDE.md

@AGENTS.md

Guidance for Claude Code in this repository. AGENTS.md above is the working agreement. The rules
under `.claude/rules/` load when a matching file is read, and can be read directly while planning:

| Rule | Loads for | Holds |
| --- | --- | --- |
| `.claude/rules/firmware.md` | `firmware/**` | layering constraints, `EXTRA_COMPONENT_DIRS`, startup consequences, boards, the vendored patch stack |
| `.claude/rules/configurator.md` | `configurator/**` | the three-way split, where a new IPC channel goes, the debug application and branding, draft and stores, live telemetry, save to board, workspaces, templates, pnpm traps |
| `.claude/rules/dashboard-editor.md` | `configurator/src/renderer/src/features/configuration/**` | the editor's five directories and what stays out of the document |
| `.claude/rules/codegen.md` | generator sources and outputs | the six generators, their inputs and outputs |
| `.claude/rules/build-and-ci.md` | `.github/**`, `.vscode/**`, `firmware/**`, `tools/**` | build fragments, what CI runs, the VS Code tasks |
| `.claude/rules/docs.md` | `docs/**`, root markdown | which document owns what, the anchors and ADR numbers to keep |

Three cooperating pieces: **firmware** on the ESP32 device, a desktop **configurator** that authors
and uploads configuration over serial, and **SimHub** on the PC feeding telemetry over the same link.
The architecture is [docs/architecture.md](docs/architecture.md); the configuration contract is
[docs/device-configuration.md](docs/device-configuration.md),
[docs/dashboard-widgets.md](docs/dashboard-widgets.md) and
[docs/control-protocol.md](docs/control-protocol.md) — read them before touching config code on
either side; decisions are in [docs/adr/](docs/adr). Links are not followed automatically: read the
file.

## Firmware builds (ESP-IDF, C++20)

Source the environment with `source tools/idf-env.sh firmware/build-x` from the root or
`cd firmware && source ../tools/idf-env.sh build-x`: the argument is a **path from the current
directory**, and a bare name from the root returns 1 and prints both forms. The script takes the
Python virtualenv that build directory was configured with, because a mismatched interpreter makes
`idf.py` refuse to build and suggest `fullclean`, which throws the build away. Plain
`source <idf-path>/export.sh` is enough for a build directory that does not exist yet.

Run from `firmware/`. Each board is a build directory plus a generated sdkconfig; always pass both
`-DSDKCONFIG` and `-DSDKCONFIG_DEFAULTS` so board defaults are not lost. ESP-IDF applies
`sdkconfig.defaults.<IDF_TARGET>` on its own.

```bash
cd firmware && idf.py -B build-t-display -DIDF_TARGET=esp32s3 -DSDKCONFIG=sdkconfig.generated.t-display -DSDKCONFIG_DEFAULTS="sdkconfig.defaults;sdkconfig.defaults.t-display-s3" build
cd firmware && idf.py -B build-guition -DIDF_TARGET=esp32s3 -DSDKCONFIG=sdkconfig.generated.guition -DSDKCONFIG_DEFAULTS="sdkconfig.defaults;sdkconfig.defaults.guition-esp32-4848s040" build
cd firmware && idf.py -B build-jc1060p470c -DIDF_TARGET=esp32p4 -DSDKCONFIG=sdkconfig.generated.jc1060p470c -DSDKCONFIG_DEFAULTS="sdkconfig.defaults;sdkconfig.defaults.guition-jc1060p470c" build
cd firmware && idf.py -B build-devkit -DIDF_TARGET=esp32s3 -DSDKCONFIG=sdkconfig.generated.devkit -DSDKCONFIG_DEFAULTS="sdkconfig.defaults;sdkconfig.defaults.esp32s3-devkit" build
```

Build fragments, CI and the VS Code tasks: `.claude/rules/build-and-ci.md`.

Flash and monitor use the same `-B` build directory: `idf.py -B build-t-display -p <port> flash monitor`.
Switching boards switches `IDF_TARGET`; `esp32p4` uses `dependencies.lock.esp32p4`. A clean checkout
runs `reconfigure` **twice** before `build`, because the vendored `esp_lvgl_port` is patched during
configure, after ESP-IDF has collected requirements. The DevKitC-1 has no display and drives four
LED outputs like every other board.

`configurator/package.json` versions the desktop application and names the release tag;
`firmware/version.txt` is the board's own, read into `PROJECT_VER` and reported by `@PR:INFO` and
the OTA status.

## Configurator (Electron + React 19 + TypeScript, pnpm)

```bash
cd configurator && pnpm install && pnpm run dev
cd configurator && pnpm run dev:debug
cd configurator && pnpm run typecheck
cd configurator && pnpm run lint
cd configurator && pnpm run build
cd configurator && pnpm run package
```

`dev:debug` starts the second application from the same package (serial console, telemetry bench,
`@PR:DIAG` charts); `typecheck` covers three projects; `build:debug` and `package:debug` do the same
for the debugger into `out-debug/` and `dist-debug/`. There is no test runner. The package's
`postinstall` runs `install-electron`, because since 44.9 Electron no longer fetches its binary on
install; without it `pnpm run dev` fails with `Error: Electron uninstall`.

## Checks and generated contracts

```bash
python3 tools/check_debug_isolation.py --check
python3 tools/check_pinned_dependencies.py
```

The first records the `#if PITRIG_DEBUG` hooks production firmware carries and fails when the set
changes; run it without `--check` to accept a deliberate change (ADR 0028). The second fails on a
dependency, action, image or tool version not pinned to one exact version, on a lock file
component no `idf_component.yml` pins, and on a pnpm workspace without the seven-day and trust
rules (ADR 0042).

Six generators own checked-in code, each run with `python3 -m` **from the repository root** and
each accepting `--check`; never hand-edit an output:

```bash
python3 -m tools.codegen.configuration_schema
python3 -m tools.codegen.telemetry_catalog
python3 -m tools.codegen.led_font
python3 -m tools.codegen.font_catalog
python3 -m tools.codegen.ui_strings
python3 -m tools.codegen.control_protocol
```

Sources and outputs of each: `.claude/rules/codegen.md`.

## Configuration is three documents

`dashboard`, `modules` and `protocol` are transferred, stored, validated and applied on their own:
`@PR:GET:<doc>` and `@PR:SET:<doc>:<json>`, one NVS record and payload bound each (192 KB / 32 KB /
1 KB), `reboot_required` only for `protocol`, and `APPLY` rebuilding the running composition without
writing storage (ADR 0024). The contract lives in the `configuration_contract` service component and
mirrors into `configurator/src/shared/`; the `documents` block of the schema must partition every
serialized root section.

## Conventions

AGENTS.md holds the rules: about 300 lines a file, no comments, minimal documentation. Firmware is
C++20 with `.clang-format` Google style, 100 columns, left pointer alignment and case-sensitive
include sorting; 2-space indent everywhere (4 in `CMakeLists.txt`), LF, final newline. The example
configurations in `configurator/src/main/templates/bundled/` are starting points, not inheritance
profiles.
