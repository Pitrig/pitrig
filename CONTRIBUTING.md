# Contributing to Pitrig

Thank you for wanting to help. This document covers what to read first, how to check your work, and
the one piece of paperwork the project needs.

## Before you write code

Read [docs/vision.md](docs/vision.md), [docs/architecture.md](docs/architecture.md) and the decision
records in [docs/adr/](docs/adr). If documentation and code disagree, the documentation wins and the
code is the bug.

**Open an issue before starting anything architectural.** A new module, a new service, a change to
the configuration contract or the control protocol, a new dependency — those are cheap to discuss and
expensive to rewrite. Bug fixes, drivers for new boards and dashboard improvements need no
permission; just send them.

The working agreement for style and structure is [AGENTS.md](AGENTS.md). The short version:

- Source files carry **no comments**. Name things so the code reads without them; if a line still
  needs explaining, change its shape or add a line to the right document under `docs/`.
- At most 300 lines a file. When a change pushes a file past that, split it along a natural seam as
  part of the same change.
- Never hand-edit a generated file; `python3 -m tools.codegen` writes them all.
- Tests only where the Testing rule in AGENTS.md allows them: few, fast, and guarding what must
  survive a release, that the configurator and a board agree on what is valid, or a plugin
  calculation a release had to fix. Everything else is validated through firmware builds, the
  static checks below and hardware verification.
- C++20, `.clang-format` Google style, 100 columns, two-space indent, LF, final newline.

## Checking your work

Every check the release run makes, from the repository root, once `pnpm install` has run in
`configurator/`:

```bash
python3 tools/check_all.py
```

It checks the pinned dependencies, the two code rules above, every generated file, the debug hooks,
the hand copies, the links between markdown files and the configurator's types and lint, and runs
the tests: the last release's templates and the
configurations in `configurator/tests/configurations/` (LEDs, PC buttons, the link and rare widget
fields, which no template sets), and the files it saves from them, must open in this configurator
unchanged, and that release must open what this one saves or call it newer. A release without that
folder reads it as first committed and leaves out a file it cannot open. A new `modules` or
`protocol` property gets a value other than its default in a new file there. The board's
configuration code of this release, built for your computer, must take what this configurator saves
from its templates and what the last release stored on a board, or what Update board reads back from
it and saves again. Where the last release calls
what this one saves newer, or its board code refuses it, the user is told to update, so the check
prints a note instead of failing: say so in the first line of the release's `CHANGELOG.md` entry.
The board part needs CMake, a C and a C++ compiler and the cJSON any firmware build fetches, and is
skipped without them and on Windows. Its second half builds each display board's dashboard for your
computer, and every template must compose on it and take the others live; it also needs Git and the
LVGL any firmware build fetches. The SimHub plugin's race scenarios need the .NET SDK and are
skipped without it. It also names what changed since the last release in what the
configurator, the plugin and the boards send each other, and in the schema, the telemetry catalog
and the protocol (`python3 tools/compatibility_report.py` lists every change), so you know which
mixes of the Compatibility rule in AGENTS.md to try. After you change a generator's source,
`python3 -m tools.codegen` regenerates its outputs.

Firmware, for every board your change can reach — the commands for all four are in
[.claude/rules/build-and-ci.md](.claude/rules/build-and-ci.md):

```bash
source tools/idf-env.sh firmware/build-t-display
cd firmware && idf.py -B build-t-display -DIDF_TARGET=esp32s3 \
  -DSDKCONFIG=sdkconfig.generated.t-display \
  -DSDKCONFIG_DEFAULTS="sdkconfig.defaults;sdkconfig.defaults.t-display-s3" build
cd .. && python3 tools/check_memory_budget.py firmware/build-t-display
```

Say in the pull request which boards you built and what you verified on real hardware. A change that
only compiles is a change nobody can review honestly.

## Licensing and sign-off

Contributions are accepted under the licence of the path they touch: **GPL-3.0-or-later** for the
firmware, the configurator and the tooling, **Apache-2.0** for the interface definitions in
`configuration/`, `telemetry/`, `simhub/` and `docs/`. See the licence section of the
[README](README.md#licence).

Every commit needs a sign-off certifying that you agree to the
[Contributor Licence Agreement](CLA.md):

```bash
git commit -s -m "feat: add a driver for the thing"
```

That adds `Signed-off-by: Your Name <your.email@example.com>`. Read [CLA.md](CLA.md) before you send
your first pull request — it grants the maintainer the right to relicense contributions, which is
what keeps a commercial exception possible for manufacturers who cannot ship copyleft. Pull requests
without a sign-off cannot be merged.

The Pitrig name and logo are not covered by any of this: see [TRADEMARK.md](TRADEMARK.md).

## Sending the change

Keep commits focused and avoid unrelated refactoring. Describe what the change does and why, name
the boards you tested, and mention any ADR you added or updated. Anything a user or a contributor
would notice gets one short line at the top of [CHANGELOG.md](CHANGELOG.md), under an `Unreleased`
heading you add if the entry above is already dated, in its **Added**, **Changed**, **Fixed** or
**Removed** group: what changes for the user, no details, opening with one of the bold labels the
changelog's introduction lists. Say so explicitly if the change raises the
configuration schema version or moves the partition table, because both cost the boards already in
use. Questions before that:
[contact.pitrig@gmail.com](mailto:contact.pitrig@gmail.com).

## Releasing

`python3 tools/release.py prepare X.Y.Z` readies a release on `main`. It raises the versions of the
configurator, the plugin and the bug report form, and the firmware's when `firmware/` or its build
container changed since the last release; it dates the `Unreleased` heading and records the
configuration schema, every new telemetry wire id with its type, unit and text, and every new code
of a coded field. Review it, commit it as `chore(release): X.Y.Z` and merge `main` into `release`.
CI builds nothing there until `python3 tools/release.py check` passes, and leaves the release a
draft to publish by hand.
