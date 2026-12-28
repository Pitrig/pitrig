# ADR 0037: The Update Channel Is the Published GitHub Release

Status: Accepted. Builds on [ADR 0022](0022-over-the-air-firmware-updates.md),
whose serial update the configurator now drives with a firmware it fetches, and
on [ADR 0035](0035-simhub-plugin-feeds-the-board.md), whose plugin the
configurator now keeps current in SimHub.

## Context

Four pieces age apart on a user's PC: the configurator, the firmware on each
board, the plugin copied into SimHub, and SimHub itself. Nothing told a user
that any of them was behind, and a board left on an older schema refuses every
save. The firmware repository is public, and CI already drafts one release per
version that carries every installer, image and the plugin; a draft becomes
visible only when it is published by hand.

## Decision

**The published GitHub release is the only update source.** The configurator
checks when it starts, once a day and on resume after a day asleep, and
`releases/latest` answers with published, non-prerelease releases only, so a
draft or a prerelease is never offered. Development builds check only with
`PITRIG_UPDATES=1`.

**The configurator updates itself on Windows alone.** `electron-updater`
downloads the next installer in the background from the release's `latest.yml`
and installs it on quit or from "Restart and update". Releases carry no
macOS build; one built locally or kept from an older release compares versions
and links to the release page.

**A board is offered the firmware of the configurator's own release**, not the
newest one: `firmware/version.txt` is built into the configurator, the image is
`pitrig-<board>.bin` from the `v<configurator version>` release, checked against
the size and SHA-256 the release lists, and installed by `Update board`. A
newer firmware would need a newer configurator to write its schema; a board on a
newer schema than the configurator is offered nothing, and a board holding a
configuration a newer Pitrig wrote is offered the configurator's own update
instead. Beside the offer it
lists what changes on that board: `CHANGELOG.md` entries open with a label
naming what they touch, and the build embeds those for boards from every
firmware newer than the one the board runs.

**The plugin is compared by file version** with the copy inside the installed
configurator, found through SimHub's uninstall registry entry as the installer
does, and replaced on request, closing and restarting SimHub when it runs.
SimHub's own version comes from the same entry, because its executables report
`1.0.0.0`; one older than the oldest version the plugin has run on is reported,
not blocked.

**The plugin starts the whole update and installs nothing.** An official build
asks `releases/latest` once a day and names a newer release; the same Status
page says when SimHub still runs an older DLL than the one on disk and when a
board reports `unsupported_schema`. Its button starts the configurator with
`--update-everything`, which runs the app, plugin and board steps above in that
order, keeps its place over its own restart in `userData/update-everything.json`
and starts nothing while the plugin reports a running game (`playing` in its
status). The plugin cannot replace its own DLL, and firmware stays the
configurator's. The board step opens no port until the user chooses one, though
the selected board may be connected already (ADR 0056), and names the board, the
port and both versions before it writes.

**A board's own screen says when it is behind.** The configurator and the plugin
send `@PR:OFFER:<version>` to a board older than their release, once per
connection and only while no game runs; the board shows a card for 15 seconds, or
until it is tapped, and stores nothing. The host compares, because a board cannot
know what is released. Firmware from before the command shows nothing, so the
card first appears with the release after the one that brought it.

**A release is never offered to a board whose link it would drop:** one whose
link has its own connector, connected over the USB-Serial-JTAG port (ADR 0029).
The plugin offers one only on Pitrig's own USB port or a known USB bridge.

## Consequences

- CI uploads `latest.yml` and the installer's blockmap to the release, and the
  build never publishes on its own (`--publish never`).
- An update offer exists only once a release is published, so publishing stays
  the one deliberate step.
- A board's firmware update needs the configurator updated first, which is the
  order that keeps schemas matching.
- The configurator and the plugin each ask GitHub once a day, anonymously and well within the rate
  limit; the update request carries nothing about the user, the board or SimHub. The usage
  statistics, on until turned off, are a separate request
  ([ADR 0040](0040-anonymous-usage-statistics.md)).
