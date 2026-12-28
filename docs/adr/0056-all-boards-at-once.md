# ADR 0056: All Boards at Once in the Configurator

Status: Accepted. Builds on
[ADR 0035](0035-simhub-plugin-feeds-the-board.md), whose handover moves a board
between SimHub and the configurator, and on
[ADR 0046](0046-one-owner-of-the-serial-link.md), whose owner keeps one link.

## Context

SimHub feeds every board on the PC at once, while the configurator knew one: a
port to pick, Connect and Disconnect, and one draft. A second board meant letting
go of the first and deciding what to do with the open work, and a board that was
unplugged for a moment had to be connected again by hand.

Keeping every board's port open was weighed and rejected. Opening the port of a
Guition ESP32-4848S040 can restart it, so each start of the configurator could
darken its screen; the relay of ADR 0034 carries one stream, the one of the board
being edited; and a configurator that hangs or closes in a race would stop every
dashboard instead of one.

## Decision

**The configurator holds the port of the selected board only.** The plugin feeds
the others. Selecting another board hands the first one back and takes the second
one over, so there is still one link, one owner of it and one relay.

**The list of boards is read without opening ports.** `BoardDesk`
(`main/device/boards/`) reads the port list of the operating system every two
seconds and joins it with the plugin's status, which names the firmware, the chip
and the safe mode of each board it feeds. An unknown port is opened only to ask
`@PR:INFO`, then closed and handed to the plugin, or kept when no board is
selected, and only when it is

- a `303A:4001` port the plugin has not named within eight seconds, or at once
  when SimHub does not run;
- a UART bridge that was plugged in while a known board on such a bridge is
  missing, which is how a moved board is found: at once when that board is the
  selected one or SimHub does not run, otherwise after three seconds in which the
  plugin has not listed it;
- a UART bridge or a `303A:1001` port whose tab was clicked.

A bridge or a `303A:1001` port that turns out not to be a Pitrig board is not
shown again until it is unplugged. A port with any other USB id belongs to
somebody else's wheel base or pedals: the configurator never opens it by itself
and shows no tab for it. Only **Choose the port by hand** lists it, says that it is
not a known board and opens it on the owner's word, for a board on an adapter this
list does not know; a board that answered there is known by that port from then on.

**A board is known by its chip.** `boards.json` in the data folder keeps every
board under a key of its own, with its model, port, speed, firmware and the name
its owner gave it. A port is matched by the chip's MAC address, which is the USB
serial number of a board on native USB and the `id` of `@PR:INFO` on any board,
then by the name of the port, then by the model, both on the same USB id. The chip
finds the board on its other connector too, but on `303A:1001` only once it has
answered there: a chip in its ROM loader shows that port as well. A board that shows
two ports has one tab, on its `303A:4001` port.

**Every board has its own work.** The draft, its undo history, the editor's state
and the file that keeps unsaved work belong to the key, so selecting a board swaps
them and asks nothing. Work made without a board stays in `draft-recovery.json`,
the file earlier releases wrote, and moves to a board of its model when that one is
selected and has no work of its own. The question which configuration to keep is
asked for moved work and when the board has stored something else since the draft
last stood beside it.

**The selected board stays selected.** Unplugged, it keeps its tab and its draft,
and it is taken back when it returns, on any port. The configurator takes a board
by itself only when none is selected: the last one when it starts, or one that is
plugged in. A board behind a UART bridge waits for a click when a game runs at the
start, because taking it can restart it.

## Consequences

- The product has no port list, no speed and no Connect. A port can be picked by
  hand under **Add a board**; the scan of every port and speed is left in the
  debugger.
- Selecting a 4848S040 can restart it; its screen is then dark until it is up
  again. On Windows it stayed lit in every hand-over with SimHub.
- Without SimHub the boards that are not selected get no telemetry.
- A plugin that predates the lines about each board names only its port, speed and
  model: its tab shows an update or safe mode after the board was selected once.
- Two 4848S040 with firmware that sends no `id` are told apart by their ports, so
  they swap names and drafts when they swap ports.
- An older configurator does not read `board-drafts/`; what is kept there waits for
  the newer one.
