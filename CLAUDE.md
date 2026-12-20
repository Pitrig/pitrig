# CLAUDE.md

@AGENTS.md

Pitrig has three cooperating pieces: **firmware** on an ESP32 board, a desktop **configurator**
(Electron, React 19, TypeScript, pnpm) that authors and uploads configuration over serial, and a
**SimHub** plugin on the PC that feeds telemetry over the same link. The architecture is
[docs/architecture.md](docs/architecture.md); decisions are in [docs/adr/](docs/adr).

## Hard rules

- Follow an approved plan to its end. Write a plan of more than three steps to the plan file named
  at session start, and mark each step as it finishes.
- For a fix, give the whole plan first and change code only after the user agrees.
- Never state what a game, the plugin or a board sends or does without running it; say "not
  checked" instead.
- Before building a mechanism, look for one that exists (`graphify explain` or `affected`, then
  grep) and name it. Build only what was asked.
- A large change (60 lines or 4 files and more) gets an independent `reviewer` pass before commit
  and push.
- Commit, branch or push only when the user asked in their latest message.
- A change to the schema, the telemetry catalog or anything the configurator, plugin and board send
  each other runs the Compatibility mixes in AGENTS.md before it is committed.
- Hooks run the fast checks when you finish and gate `git commit` and `git push`: fix what they
  report, never work around them.

## Where the details are

The rules under `.claude/rules/` load when a matching file is read. Read them directly while
planning, and read `build-and-ci.md` before the first firmware build of a session:

| Rule | Loads for | Holds |
| --- | --- | --- |
| `.claude/rules/firmware.md` | `firmware/**` | layering constraints, `EXTRA_COMPONENT_DIRS`, startup consequences, boards, the vendored patch stack |
| `.claude/rules/build-and-ci.md` | `.github/**`, `.vscode/**`, `firmware/**`, `tools/**` | firmware build commands per board and the environment trap, build fragments, what CI runs, the VS Code tasks |
| `.claude/rules/configurator.md` | `configurator/**` | the three-way split, where a new IPC channel goes, the debug application and branding, draft and stores, live telemetry, save to board, workspaces, templates, pnpm traps |
| `.claude/rules/dashboard-editor.md` | `configurator/src/renderer/src/features/configuration/**` | the editor's six directories and what stays out of the document |
| `.claude/rules/codegen.md` | generator sources and outputs | the six generators, their inputs and outputs |
| `.claude/rules/docs.md` | `docs/**`, `.claude/rules/**`, the root README, AGENTS, CLAUDE and CONTRIBUTING | which document owns what, the anchors and ADR numbers to keep |

Before touching configuration code on either side, read
[docs/device-configuration.md](docs/device-configuration.md),
[docs/dashboard-widgets.md](docs/dashboard-widgets.md) and
[docs/control-protocol.md](docs/control-protocol.md). Links are not followed automatically.

## Checks

```bash
python3 tools/check_all.py
```

It runs from the repository root what the release run checks: pinned dependencies, the code rules,
every generator with `--check`, the debug hooks, the hand copies of the board list, board facts and
asset format versions, the configurator's typecheck, lint and tests; `--release` adds
`tools/release.py check`. It also notes, since the last release, the contract files changed, what
`tools/compatibility_report.py` finds changed in the schema, the catalog and the protocol, and
`feat` or `fix` commits with no changelog line. `python3 -m tools.codegen` regenerates every output.
Tests are few: they guard what must survive a release, that the configurator and a board agree on
what is valid, and plugin calculations a release had to fix; AGENTS.md "Testing" says when one may
be added and with which tools. They run locally and in the release workflow, not on every push;
`firmware/tests/` builds the firmware's configuration code, and its dashboard with LVGL, for the
computer, for the tests in `configurator/tests/`.

## Configuration is three documents

`dashboard`, `modules` and `protocol` are transferred, stored, validated and applied on their own:
`@PR:GET:<doc>` and `@PR:SET:<doc>:<json>`, one NVS record and payload bound each (192 KB / 32 KB /
1 KB), `reboot_required` only for `protocol`, and `APPLY` rebuilding the running composition without
writing storage (ADR 0024). The contract lives in the `configuration_contract` service component and
mirrors into `configurator/src/shared/`; the `documents` block of the schema must partition every
serialized root section.

## Conventions

Firmware is C++20 with `.clang-format` Google style, 100 columns, left pointer alignment and
case-sensitive include sorting; 2-space indent everywhere (4 in `CMakeLists.txt`), LF, final newline.
The example configurations in `configurator/src/main/templates/bundled/` are starting points, not
inheritance profiles.
