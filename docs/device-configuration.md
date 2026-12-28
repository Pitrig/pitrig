# Device configuration

This document defines the configuration contract implemented by the firmware
and read by the desktop configurator. Its version, property table and bounds
live in `configuration/configuration_schema.json` and its generated reference,
[configuration-schema.md](configuration-schema.md). Earlier schemas are
intentionally not part of the current contract.

## Hardware identity and user configuration

Every firmware build selects one immutable hardware board identity with
`CONFIG_PITRIG_FACTORY_BOARD_*`. The board registry resolves that identity to
the firmware drivers for hardware physically built into that board. Firmware
reports the stable board identifier; the configurator maps it to its local
supported board profile.

User configuration cannot change the physical board. Every configuration
document must contain the same board identifier — all three of them do, which is
what makes each answerable on its own — and a mismatch is rejected before
saving.

Configurator board profiles:

| Board identifier | Logical display |
| --- | --- |
| `t_display_s3` | 320 × 170 |
| `guition_esp32_4848s040` | 480 × 480 |
| `guition_jc1060p470c` | 1024 × 600 |
| `esp32s3_devkit` | none — the board has no display |

Hardware is composed from two sources:

1. **Board-provided hardware** is physically built into the selected board and
   declared by its immutable board-registry mapping.
2. **User-configured hardware** is an optional bounded list of supported
   devices and driver settings in the sparse device configuration.

The user-configured hardware list may be empty. It is not limited to displays:
supported entries may represent buttons, encoders, LEDs, touch controllers, or
other peripherals. Only hardware types and drivers implemented by the current
firmware may appear in the list.

For the current configurator contract, a display provided by the board is
enabled by default. Its driver, transport, pin assignments, logical dimensions,
and other board-owned settings are read-only. The configurator displays this
information but does not allow the user to disable, replace, or edit the
built-in display. The optional hardware list therefore does not duplicate that
display. Logical dimensions are held by the configurator board profile rather
than transmitted by firmware or stored in device configuration.

User configuration is not one document. It is three — `dashboard`, `modules`
and `protocol` — each transferred, stored, validated and applied on its own. See
[Public payload](#public-payload) for what each carries and
[ADR 0024](adr/0024-separate-configuration-documents.md) for why.

Pitrig loads them in this order:

1. The three board-only factory documents compiled into firmware.
2. Whatever is stored, one document at a time on top of them.

A document with no stored record therefore runs its factory value while the
others run what was saved. The factory documents enable no additional hardware
devices, modules, or widgets. A clean flash or reset still initializes a
board-provided display, but the screen has no dashboard content.

A saved replacement takes effect after restart. `APPLY` is the exception: it
validates one document and rebuilds the running composition from it without
writing storage, so an editor can preview a change live. The stored
configuration is unchanged, and a restart returns to it. The protocol document
is the one this cannot help: the link is selected once at startup, so applying
it stages the setting and rebuilds nothing.

## Sparse authoring format

JSON is the human-readable format for configurator projects and presets. It is
sparse: omitted sections and properties are not expanded through a board
profile.

The configurator can create, load, save, and edit this JSON without a connected
device. The root `board` selects the local immutable board profile used for
display dimensions and preview. The draft of a board remains available after it
is unplugged, and every board has its own
([ADR 0056](adr/0056-all-boards-at-once.md)). **Load from
board** is the explicit operation that discards the local draft in favor of the
connected device configuration. **Save to board** requires the draft and
connected device to have the same board identifier.

The smallest valid configuration is:

```json
{
  "board": "t_display_s3"
}
```

This configuration produces an empty dashboard on the board-provided display
and creates no additional user-configured hardware devices.

Presence rules:

- `board` is always required.
- The optional user-configured hardware list may be absent or empty.
- A missing user-configured hardware device, module, or widget is disabled and
  is not created.
- Missing user-configured hardware does not disable capabilities declared as
  built into the board.
- A missing property inside a present component uses that component's bounded
  firmware default.
- A missing telemetry transport uses the immutable board default.
- The default telemetry UART baud rate is `921600`.
- The Guition ESP32-4848S040 is the exception, and it is expressed in documents
  rather than in the default: its telemetry runs over the board's CH340 bridge,
  which does not hold `921600`, so the configurator fills
  `telemetry_transport.uart.baud_rate` with `460800` when it creates, opens,
  converts or applies a template onto a document for that board, and when it
  saves one to the board, if the document names no rate of its own; resetting
  the speed on the Protocol page returns it to `460800` too. An explicit `921600`
  survives all of these and has to be changed by hand. The board's factory
  payload names the same rate, and a sparse document is never expanded through a
  board profile, so the property has to be present to have an effect.
- Unknown properties are rejected. In a document read from a board, unknown
  properties and telemetry fields mark it as written by a newer Pitrig instead
  (see "Keeping the draft and the board together").
- Loading a preset inserts only the properties explicitly present in that
  preset.

Board presets are examples, not inheritance profiles. Applying one preset must
not silently add unrelated modules, widgets, or transport settings.

Colors use `"#RRGGBB"`, or `"#AARRGGBB"` with alpha first as in SimHub; an LED dims by its alpha.

## Dashboard widgets

Screens, containers and slots, the widget types and their sources, captions,
conditional styling and colour ramps are in
[dashboard-widgets.md](dashboard-widgets.md).

## Authoring in the configurator

The window is a rail of seven workspaces — **Dashboard**, **Modules**,
**Controls**, **Protocol**, **Configs**, **Firmware**, **Info** — reachable with
`Cmd`/`Ctrl` and a digit, over one page at a time. The boards of this PC are tabs
above it: the selected one is edited, and the plugin feeds the others
([ADR 0056](adr/0056-all-boards-at-once.md)). Dashboard has pages of its
own (Canvas, Templates, Fonts, Images); `Save to board` sits above them and
applies to the document rather than to the page. Each destructive device action
lives beside what it affects: erasing the font package on Fonts, the images on
Images, and resetting the board's configuration to factory on Firmware, with the
other board actions. Restarting the board is not destructive and sits wherever a
restart is the next step — the dashboard toolbar and Firmware.

Configs holds files: the open setup with `New`, `Open…`, `Save…` and `Share…`,
and one recent list of the files opened or saved and of the copies Pitrig keeps
itself, such as the backup `Update board` takes. While a board is connected, one
line says whether it holds this setup, beside `Load from board`. Loading, saving
or erasing one document alone, and editing its JSON, are in the Pitrig Debugger.

The **Transport** section is last on the Protocol page and folded closed. It is
the only setting that decides whether the configurator can reach the board at
all — a speed a USB-serial bridge cannot hold leaves a board that answers
nothing — so its controls arrive disabled behind a warning, and a tick unlocks
them for one visit, the UART pins with them. A wrong pin costs less than a wrong
speed: firmware checks the pair against the board's own and refuses a document
that names another, so it ends in a refused save rather than a dark board.

Shared layers sit beside the screen tabs. A layer opens like a screen, drawn
over the dimmed screen it names first, and its panel ticks the screens it is
shown on and sets each one's offset; a screen's canvas draws its layers above
its own widgets without letting them be picked. `Move to a shared layer` in a
widget's menu moves top-level widgets between the open screen and a layer.

The template library holds dashboards — a whole document, whose `Add` appends
its screens to the open dashboard and whose `Use` replaces it — and widgets,
one widget with its subtree and `Add` alone. A dashboard is scaled to the board
in hand on the way in; a widget arrives at the size it was saved at, and
`Save to templates` takes the selected widget or, with none, the whole
dashboard. Each saved template is one `.pitrigdash` file holding its images and
fonts ([ADR 0041](adr/0041-dashboard-files.md)): its card shares that file, and
the section's Open adds one received from somebody else. `Add` brings the shared layers those screens show, and copies them onto
the screens instead when the dashboard already holds four. Placing a widget is a
mode: the fragment follows the pointer until a click lands it, shrunk only when
it would not otherwise fit.
Choosing a different board while a draft is open is a layout transfer,
confirmed in the numbers the new display produces, with the same
`Fit`/`Stretch` preference the Configs page uses
([ADR 0023](adr/0023-dashboard-templates-and-layout-transfer.md)).

`Share…` saves the open dashboard as one `.pitrigdash` file with its images and
the fonts another PC may lack, and `Open…` accepts it beside a configuration
file ([ADR 0041](adr/0041-dashboard-files.md)). Opening one replaces only the
dashboard, scaled to the board in hand like a template, and keeps the LED and
connection settings; its images and fonts join this PC's libraries, renamed
where this PC already uses the name for something else, and the next
`Save to board` installs them.

Supported bindings are listed in the generated
[telemetry catalog](telemetry-catalog.md); the binding input shows the field's
category, type, unit, recommended update rate and wire ID. Files and the
configurator name fields; on the board a binding is the wire id, and each
document carries the table of fields it reads, which the configurator writes
when it sends the document and removes when it reads it back (ADR 0051). A name
an earlier catalog used is converted wherever a document is opened, and a field
no game sends any more is removed with what showed it, as the open report says.
A coded field such as `transmission.gear_number` shows as words through the
document's `labels`, and a number can follow SimHub's own unit with "as in
SimHub", which writes the transform's `unit`.

The canvas and the inspector edit the same draft. Dragging and resizing write
absolute logical `x`, `y`, `width` and `height` and keep the widget within the
display bounds; selecting empty canvas exposes the screen's `background_color`.
A press that moves less than 4 screen pixels is a click: it selects and writes
nothing, and a move, a resize, a drawn box or a selection box then follows
the pointer from the press point, with `Escape` putting everything back. The
grid pulls only near a line, `Cmd`/`Ctrl` turns snapping off, `Shift` keeps one
axis and `Alt` drops a copy.
Every widget may define `z_index` from `-32768` through `32767`: larger values
render above smaller, missing values default to zero, and equal values use
stable configuration order so the preview and the device agree. A drawn widget
arrives with more than its box: a text widget carries the draft's commonest font
and an empty source, a bar, an arc, an indicator and a graph each carry a
starting binding and their colours, an indicator six segments and a slot two
pages, and a new image widget starts on the first image in this PC's library,
because without one it has nothing to draw.

The canvas draws live telemetry whenever the [SimHub plugin](simhub-plugin.md)
answers the bridge the Protocol page shows, with the widget's `unavailable_text`
for a value the stream does not carry, and sample values when it is not or has
sent nothing for the board's two-second idle time (a
switch in the canvas status bar turns them into each source's zero placeholder).
While the
configurator holds a board the bridge forwards the plugin's stream to it
unchanged, which is what lets a session drive the canvas and the board at
once — the control protocol carries no command for reading values, and a board
admits one link ([ADR 0034](adr/0034-configurator-telemetry-bridge.md),
[ADR 0035](adr/0035-simhub-plugin-feeds-the-board.md)). Template thumbnails
draw the sample values. Nothing
about this touches the document.

A click selects the outermost container of the widget under the pointer. A widget
its rule hides and an empty slot page are selected only where nothing drawn lies
under the pointer. Double-click opens a container, `Cmd`/`Ctrl`-click selects the
deepest widget, and `Escape` steps back out. A drag that starts on a selected widget
moves that widget, also when a click there would select a container around it.

Where a dragged widget lands:

- It stays in its container while the pointer or the widget's middle is inside,
  unless the drag enters a container nested in it.
- Outside, the innermost container that holds its whole box and the pointer takes
  it. With none, it goes to the screen once it no longer touches its own container.
- A container that already lay over it when the drag began does not take it, except
  one of its outer containers or, for a widget on the screen, a shape outside slots.
- A container its rule hides takes nothing unless it is open or selected.
- `Cmd`/`Ctrl` keeps the container, and a drag of several widgets never changes it.

A new widget lands in the container being worked in, and `Duplicate` and paste
step the copy 8 pixels from the previous one. Dragging a screen tab reorders the
screens — the order the device swipes through, so it is a document edit — and a
`goto_screen` action names a screen by `id`, so reordering never breaks one.

The layer list, `Cmd`/`Ctrl`+`L` and the widget's context menu lock or hide a
layer for the editing session; a locked widget lets the pointer and the
selection box reach what is under it, and `Alt`-click picks the next widget
under the pointer. Locking and hiding are the editor's own state and never reach
the document, which the
device would reject for the unknown properties. Editing is undoable, so nothing
destructive asks for confirmation. Keyboard editing works on the selected
widget wherever focus is, except inside a text field: arrows nudge by one
logical pixel (ten with `Shift`, resizing with `Cmd`/`Ctrl` and `Alt`),
`Delete` removes, and `Cmd`/`Ctrl` with `Z`, `Shift+Z`, `C`, `V`, `D`, `G`,
`Shift+G`, `S`, `]` and `[` undo, redo, copy, paste, duplicate, wrap in a
container, unwrap, save to a file, bring to front and send to back (`Alt` with
a bracket moves one step). `Cmd`/`Ctrl`+`S` saves to a file and never to the
board, because saving to the board delivers fonts and images and can restart it. A copied
widget travels as JSON through the system clipboard, and a pasted fragment is
validated against the same schema allow-list the device payload uses.

The Modules page draws every lamp numbered where it is mounted and lit as the
board would light it: from SimHub while a game or a replay sends values, and
otherwise from a simulator whose switches and sliders are the values the
device's layers read; **Show on the board** sends those values to the connected
board in place of SimHub's while the page is open. Its colours ignore the device
brightness, so a dim strip still reads. Clicking a lamp only selects the layer
whose colour it shows; with **Pick lamps** on, a click adds a strip's lamp to
the selected layer or takes it away, dragging does the same for a run, and each
change has an Undo notice;
the inspector writes the same set as text, `3-6, 30-27`, a run written high to
low running backwards; on a matrix the clicks paint the selected layer's pixels.
`Cmd`/`Ctrl`- or `Shift`-click in the layer
list picks several layers to edit together, `Cmd`/`Ctrl` with `Z` and `Shift+Z`
undo and redo on every tab, and `D`, `Delete` and `Escape` duplicate, remove and
deselect on Layers. Layers of one group stand together under its header, which
switches them all and opens the rules they share; a layer takes the group of the
place it is moved to, and a group without layers disappears.

**Profiles…** above the layers opens a table of the groups each profile shows and
a list that gives a profile to a game or to a car, which can be picked once SimHub
has reported it. The preview shows the profile chosen above the layers and, while
a game runs, follows the one the game calls for. With SimHub on another computer
only the preview follows the game: a board the configurator holds keeps its
profile. A board that shows the preview keeps the profile shown last until a game
or a button changes it, or it restarts.

**Add layer…** opens the library: single items, sets whose parts can be left out,
and a rev bar builder for a matrix, all drawn by the same painter as the preview.
What it adds is plain layers and pictures, in place of those that show the same
thing on the chosen lamps. The document does not say where they came from: a flag
and a gear digit are recognised by the field they watch, a rev bar by its layers'
names and an `engine` field, and a colour scheme finds the layers to repaint by
their colours, because no two roles of any two schemes share one, nor does a
flag. Where two would look alike they differ by a few steps, so keep that when a
scheme changes.

The **Controls** workspace works like a game's controls screen: the actions of
the open dashboard on the left, the button that does each on the right. **Assign**
on an action takes the next input SimHub reports, or one of the board's own
buttons, which it offers as Button 1 and Button 2 on a T-Display-S3 and which
need no SimHub (there it ignores the board's own gamepad as SimHub reports it); **Assign the main actions one by one** walks through the basic
ones, and a button that does something already asks before it is replaced. The page asks the plugin for every input
change while it is open and lights each action and input as it is held; on a
board with a display a small screen shows where the action acts. An action is
logical button N of [ADR 0038](adr/0038-pc-buttons-drive-the-board.md): the
wiring goes into the modules document's `inputs` and the actions into
`dashboard.controls`, so a template's action for a button this board has not
wired shows as not assigned yet. Button numbers, names and the rotary switch's
positions sit below; the screen rules and the idle return home need no button
and sit in the canvas inspector with nothing selected, under **Automatic screen
changes**. When a dashboard is replaced, the actions that still apply to it are
kept. While the configurator holds a board, the plugin uses the draft's wiring
for it, so a new assignment works before it is saved.

### Keeping the draft and the board together

Three things can differ, so the configurator tracks three: what the board has
stored, what it is showing, and the draft in the editor. A save moves the first,
a live `@PR:APPLY` moves the second, and both of them equalling the draft is what
being in sync means. The per-document chip says which one is behind — not on the
board while the screen is stale, shown but not saved while the board draws a
draft it would lose on a restart.

Where they part company the configurator asks rather than picks. A board that has
stored something else since its draft last stood beside it, whether under an open
editor, on another PC or while it was unplugged, raises one question with three
answers: take the board's
configuration, show the draft on the board without writing it, or save the draft.
So does a draft made without a board when it meets one. A draft that is only newer
than the board raises none: that is unsaved work, and the board's tab carries a dot.
Live apply stays off until the question is answered, so a board is never quietly
overwritten by a draft its author had forgotten about, and what else holds live
apply back is named where it happens — safe mode, a draft targeting another
board, a font the board does not hold, a draft that does not validate.

The draft is kept: one second after an edit, while it holds work that is not in
a file or on the board, the configurator writes it to its data folder, with the
settings of a template being made, and restores it after the next start, when its
board is selected, with a way to discard it. The file is
`board-drafts/<key>.json` for a board and `draft-recovery.json` for work without
one. A draft that does not open, or that stops the window twice in a row, is set
aside beside it as `….unreadable.json`. A
draft that replaces another one — opening a file, a template, or loading from
the board — goes into the undo history under its own file name, so undo brings
it back and a notice offers that.

A board whose firmware reads another configuration schema still connects: its
documents are read and migrated into the draft, and nothing is written to it
until the Firmware page has installed firmware for this schema. The board then
draws its built-in dashboard, because it refuses records of the old schema, and
`Save to board` puts the draft back.

A board document that fails validation only on property or telemetry field
names this configurator does not know was written by a newer Pitrig. The board
still connects, the document is not adopted into the draft, and every write to
the board is refused with advice to update Pitrig, while `Reset to factory`
stays allowed. A document that breaks only a check the board's firmware does not
make — a lamp ramp out of order, a graph with no room for its plot — still
opens, and so does such a file or template: the check holds back only the draft,
so the Configs page names what to fix and `Save to board` waits for it. Any
other failure is a damaged reply.

The board is asked `@PR:INFO` every five seconds while it is connected and no
operation is running, which is what notices a document written from elsewhere;
the configuration is re-read only when a generation actually moved. `INFO`
carries no font or image fields and the poll re-reads neither package, so one
installed behind the editor's back goes unnoticed. A restart the board takes on
its own stays invisible to it too, because the reply carries what is stored
rather than what is composed.

### Saving to the board

`Save to board` is one sequence in the main process: work out which documents
differ from what the board is holding, resolve the families the dashboard names
against the font library and its images against the image library, build a
package of each, send a package only when the board does not already hold it,
and `@PR:SET` each differing document —
protocol first, dashboard last, so a partial failure leaves the cheap writes
done and the expensive one untouched. A document that matches the board is not
written at all, which is why changing a baud rate no longer costs sixty
kilobytes of dashboard.

A board on older firmware than the configurator ships is asked first, with
`@PR:VALIDATE`, whether it accepts the differing documents: its schema number can
match while it lacks a newer widget type, field or limit, and `@PR:SET` would
find that out only after the fonts and images had gone up. A refusal stops the
save before anything is sent, and on a board that updates itself it offers
Update board.

How it ends depends on what it did. A face or an image the board did not have
becomes usable only after a restart, so installing either ends in `@PR:REBOOT`
and a reconnect — as does saving onto a board that already owes a restart for a
font or image package it has accepted, as does writing a dashboard whose images
need a larger buffer than the board holds and than `psram_largest`, its largest
free block (a restart allocates that buffer after the fonts and before the
dashboard, where `@PR:APPLY` would free the old one and look for one block), as
does writing the protocol document, and as does writing anything at all onto a
board in safe mode, which is how it leaves safe mode.
That last one is the whole reason the document is separate: the link is selected
once at startup, so a transport written without a restart would be a setting
that is stored and not in force, and the firmware says so by answering
`reboot_required=1` for that document alone. A changed speed also means the
board comes back at the new one, so on a UART link the reconnect asks at the
stored speed, the old one and the board's own in turn.
A protocol that names no speed is compared and written with the board's own, as
under [Sparse authoring format](#sparse-authoring-format), so it costs no write
and no restart on a board already at that speed.
Otherwise the save ends in `@PR:APPLY` for each document it wrote, which
rebuilds the running composition from what was just written to NVS. That is why
an ordinary save costs no dark screen.

## Fonts

Production firmware exposes no compiled dashboard font families. Every widget
font reference uses a stable family identifier plus `size_px` and resolves to
an uploaded TTF or OTF face that the device rasterizes at the requested size.
Widget fonts must be explicit; a text widget without a title does not require a
title font. Family resolution is exact: an unavailable family causes dashboard
composition to report an error instead of silently selecting another font. A
pixel size never fails to resolve, because it is rasterized from the installed
face.

Font family identifiers contain 1 to 31 lowercase ASCII letters, digits, `_`,
or `-`. `size_px` is an integer from 1 through 255. One configuration may
reference at most 8 families. Font files are not part of this JSON document or
configuration NVS.

A font may name a `fallback` family, tried for the glyphs the first one does not
have:

```json
"font": { "family": "roboto_black", "size_px": 40, "fallback": "material-icons" }
```

That is what puts an icon and a number in one widget — the icon family carries no
digits and the text family carries no icons, so a value of `⛽ 46.2 L` needs both.
The fallback resolves exactly like the family it backs, and the device builds it
at the same `size_px`, so it costs one more font of memory and counts as one of
the eight families a configuration may name. The configurator ships **Material
Icons** in its font library and offers a picker of the racing-relevant glyphs
beside every caption and affix field, so an icon is typed as itself rather than
as a codepoint.

Uploaded faces are stored as one checksummed package in a dedicated partition.
The package format and firmware validation rules are defined in
[Font asset storage](font-assets.md), including its separate bounded serial
upload protocol. Installing a new package requires a reboot before its families
can be selected; changing only a `size_px` of an installed family requires
neither an upload nor a restart.

A family identifier is not free text: it is the id of an entry in the
configurator's font library, which is what lets a document name a face without
carrying one. Saving to a board resolves every family the document names against
that library, builds a package holding exactly those, and installs it only when
the device does not already report the same `crc` and `entries`; what the save
does next is under [Saving to the board](#saving-to-the-board). A family the
library cannot resolve stops the save before anything is written and asks for a
file, after it has tried Google Fonts for a family the catalog knows. An image
identifier is the id of an entry in the image library the same way
([ADR 0018](adr/0018-uploaded-image-assets.md#amendment-the-configurator-keeps-a-copy-of-the-images-it-installs)):
the save installs exactly the images the dashboard draws, keeps the board's own
copy of one this PC lacks, and stops before writing when an image is on neither
or when installing would remove a picture only the board holds. The board copies
every face of its package and decodes every image the dashboard draws into
external RAM at startup, so a save also stops when the fonts and images the
board would hold pass what it can hold and more than it holds now. What it can
hold is the `psram_free` of `@PR:INFO`, plus the `font_memory` and
`image_memory` it holds, less 512 KB; a board that sends no `psram_free`, or
owes a restart, uses the `assetMemoryBytes` measured for its board instead.
The DevKitC-1 has no figure.
Firmware checks fonts and images alike before it lets a configuration replace
the running dashboard.

## Control protocol

The `@PR:` commands, the `INFO` and `DIAG` replies, their error tokens and the
NVS record rules are in [control-protocol.md](control-protocol.md).

## Public payload

The public payload is a bounded sparse JSON document. The configurator sends it
directly; there is no binary codec or hexadecimal wrapper. The serial protocol is
line-oriented, so payloads must be compact single-line JSON without literal CR or
LF bytes. Whitespace inside that one line is valid, but the configurator should
use `JSON.stringify` output.

There are three of them, and each is transferred and stored on its own. Every
one carries `board`, which is what makes it answerable for arriving at the wrong
hardware, plus the sections belonging to it — and is rejected if it carries any
other:

| Document | Top-level properties | Maximum payload |
| --- | --- | --- |
| `dashboard` | `board`, `dashboard.transition`, `dashboard.smoothing`, `dashboard.controls`, `dashboard.screens` | 196608 bytes |
| `modules` | `board`, `hardware`, `more_hardware`, `led_groups`, `led_profiles`, `inputs`, `own_fields`, `fields`, `labels` | 65536 bytes |
| `protocol` | `board`, `telemetry_transport` | 1024 bytes |

The shape of every root property is in the generated
[configuration-schema.md](configuration-schema.md).

A document owns the sections listed against it completely: an omitted section
means the author says it holds nothing, not that the device should keep what was
there. Sections belonging to another document are left exactly as they were, so
writing the protocol document cannot disturb a dashboard.

The smallest valid document of any kind is `{ "board": "t_display_s3" }`.

In memory the three are one bounded structure. A replacement is parsed over the
sections it owns and the **whole** result is validated, so writing one document
re-checks the other two as they currently stand rather than trusting that they
passed once. No rule spans two documents today: what is checked is each section
against the board — the board identifier itself, an LED pin the board does not
leave free and the four-output ceiling, the transport and its UART pins and baud
rate — and then, within the dashboard, the screen and widget bounds, every
widget reference and its parent, at most 32 tap targets, at most one `lap_timer`
modifier, and the font-family budget over every widget.

On a board whose profile declares no display — `esp32s3_devkit` — a `dashboard`
document naming any screen is rejected outright with `invalid_dashboard` at
`dashboard`; a dashboard with no screens is accepted, and no dashboard rule is
checked at all. The board and hardware rules still apply, so such a board
configures its LED outputs and its link normally.

Property names are snake case, placement is `x`, `y`, `width` and `height`,
and the complete property table is generated into
[configuration-schema.md](configuration-schema.md).

The current board mappings expose GPIO 43 for UART TX and GPIO 44 for UART RX;
other pairs are rejected to prevent collisions with display, flash, PSRAM,
strapping, or USB pins. Native USB CDC is supported by `t_display_s3` and
`guition_jc1060p470c`. The `guition_esp32_4848s040` display mapping occupies a
native USB pin and therefore uses its board-default UART transport. Explicit
UART configuration is not exposed for `guition_jc1060p470c` until a safe board
connector pin mapping is part of the public hardware contract.

Firmware parses every received or persisted document and rejects malformed
JSON, unknown or duplicate properties, unsupported component shapes, board
mismatches, values outside bounded ranges, invalid or incompatible bindings,
modifiers, and transforms, and invalid widget geometry. Validation in the
configurator improves feedback but does not replace this firmware boundary
check.

The bound on a single numeric property is stated once, in
`configuration/configuration_schema.json` beside that property's type and
default, and generated into all four readers: the firmware validator, the
configurator's validator, the number fields of the editor, and the accepted
window printed in [configuration-schema.md](configuration-schema.md). Changing
such a bound means changing the schema and regenerating — the numbers quoted
in this guide follow it rather than the other way round. Rules that are not a
range over one property — a ramp whose stops must climb, an arc whose ring has
to fit its widget, a slot page whose trigger decides what else it may carry —
stay hand-written on both sides, because none of them can be stated as two
numbers.

A strip and a matrix are authored like this — two devices, two pins:

```json
{
  "board": "guition_jc1060p470c",
  "hardware": [
    {
      "type": "rgb_strip", "id": "rev", "pin": 32, "count": 16,
      "brightness": 120, "current_limit_ma": 1500,
      "effects": [
        { "type": "steps", "id": "shift",
          "source": { "binding": "engine.rpm_percent" },
          "minimum": 0, "maximum": 100,
          "steps": [
            { "threshold": 0.00, "color": "#00C853" },
            { "threshold": 0.92, "color": "#D50000" }
          ] },
        { "type": "solid", "id": "yellow", "color": "#FFBF00",
          "gate": "conditions",
          "condition_source": { "binding": "session.flag.yellow" },
          "conditions": [ { "op": "at_or_above", "value": 1 } ],
          "hold_ms": 1500, "blink_ms": 250 }
      ]
    },
    {
      "type": "rgb_matrix", "id": "panel", "pin": 33,
      "width": 8, "height": 8,
      "order": "serpentine", "origin": "top_left", "rotation_deg": 0,
      "effects": [
        { "type": "text", "id": "gear", "font": "bold_6x8", "color": "#FFFFFF",
          "source": { "binding": "transmission.gear_number" },
          "condition_source": { "binding": "engine.rpm_percent" },
          "color_rules": [
            { "op": "at_or_above", "value": 97, "color": "#D50000", "blink_ms": 150 },
            { "op": "at_or_above", "value": 90, "color": "#FFD600" }
          ] }
      ]
    }
  ],
  "labels": [
    { "field": "transmission.gear_number",
      "labels": [ { "code": -1, "text": "R" }, { "code": 0, "text": "N" } ] }
  ]
}
```

The rules behind this are [ADR 0030](adr/0030-addressable-led-peripherals.md);
what the document must satisfy:

- A strip and a matrix are **separate devices, not segments of one chain**,
  each on a data pin the board declares free, and two devices may not name the
  same pin. A board drives four, because both chips have four RMT transmit
  channels — the DevKitC-1 included. Lamp numbering is per device and starts at
  zero.
- An `rgb_strip` is a pin and a `count`; its optional `segments` describe the
  mounting as straight runs in wire order, whose counts must sum to the strip's
  own, and a matrix carrying any is rejected. A layer on a strip lists `parts`,
  runs of `from`, `count` and `reversed` inside the strip, none covering all of
  it, and `layout` either joins them into one line or paints the whole effect
  in each; a layer on a matrix carries none. An `rgb_matrix` is a pin and a
  `width` by `height` grid — eight by eight by default, sixteen at most — with
  its wiring `order`, `origin` corner and quarter-turn `rotation_deg`. The
  device's `brightness` is the one brightness; a layer has none.
- Every layer whose gate holds paints, and a shared lamp goes to the layer that
  **lit most recently**; layers that came up in the same frame keep authored
  order. That is the opposite of a widget's styling rules, because a device
  composes a picture out of several things being true at once.
- A device holds up to 48 layers and 20 pictures. With more than 32 layers or 8
  pictures on one, or more than 28 KB in `hardware`, `inputs` and `labels`, a
  board's document and a saved file name the devices `more_hardware` instead of
  `hardware`, so that a configurator up to 0.6.5 takes them for newer, not damaged.
- A gate's `conditions` compare the layer's `condition_source`, or the `binding`
  a rule names for itself, which may carry its own `hysteresis`; `condition_match`
  asks for any of them or for `all`. A rule with an `event` — `changed`,
  `increased`, `decreased` — waits for the moment its value moves and is rejected
  without a `hold_ms`. A `conditions` gate names a `condition_source` even when
  every rule has a field of its own.
- `led_groups` hold the same rules for many layers of any output, each rule with
  its own `binding`. A layer names its `group`, which must exist, and paints
  while its own gate and its group both hold; `enabled: false` darkens the group.
- `led_profiles` names up to eight `profiles`, the `fallback` the board starts
  with, and `choices`, which give a `profile` to a `game` or, with a `car`, to one
  car of it; profiles are counted from 1. The plugin reads the choices, with the
  row of a car before the row of its game and `fallback` for the rest. A group's
  `hidden_profiles` has bit 0 for the first profile and hides the group in every
  profile whose bit is set; a bit without a profile is rejected. A button's
  `next_led_profile` stands in `dashboard.controls.more_bindings`, which only a
  board's document and a saved file have.
- `own_fields` name values of SimHub the catalog does not have
  ([ADR 0055](adr/0055-own-fields-from-simhub.md)): an `id` — the letter of its
  type and one more character — a `name`, a `source` (`property` when absent,
  `ncalc` or `javascript`), the `expression` and a `rate`. The plugin reads them
  and the firmware passes over them. The draft, a saved file and a template bind
  `own.<id>` and a board's document the bare id; a binding whose definition is
  gone is valid and stays without a value.
- `color_rules` are the exception and are first-match: each compares
  `condition_source` and sets any of `color`, `background_color`, `blink_ms`
  and `hold_ms`; a rule that sets none is rejected, as is a `condition_source`
  nothing reads or a gate or rule without one. `color` repaints what the layer
  draws, black pixels of a sprite excepted; `background_color` fills the lamps
  the layer covers first and stays through the dark half of a blink, so a black
  one hides the layers below; with the layer's `background_everywhere` it fills
  every lamp of the device, the gaps of a drawn shape too; a rule's `blink_ms`
  takes over from the layer's while it holds and `hold_ms` keeps it applied after
  it stops matching.
- A type the firmware does not know is rejected rather than ignored. Matrix
  artwork travels inside the document as palette-indexed pixels — no partition,
  no upload, no restart — and a strip's sprites are one row tall, a matrix's at
  most sixteen across; a digit past the end of the palette leaves the layers
  below visible. Breaking changes to
  public properties require a later schema version; compatible bounded
  extensions must be recorded in an ADR.

The schema retains deterministic limits. They are generated from
`configuration/configuration_schema.json` together with the firmware structures
and the configurator types, and the current values are listed in
[configuration-schema.md](configuration-schema.md). The widest payload bound is
196608 bytes of compact JSON — the dashboard's, which at the ~350 bytes a widget
measures carries around 560 of them; it is what sizes the shared line, record and
reply buffers, while the `modules` document is held to 64 KB — enough for a
matrix's artwork to travel inline — and `protocol` to a kilobyte. That is
the tighter of the two bounds a dense dashboard meets: the per-type widget pools
add up to more widgets than one payload can carry, and a single screen addresses
at most 255 of them whatever the pools hold. Those buffers live in external memory, and so does the parser's document:
the parser points cJSON's allocator at PSRAM, because the SPIRAM policy sends
every allocation under 16 KiB to internal RAM and a document is thousands of
small nodes.

The property table, object shapes, enumerations, and rejection reasons in that
generated reference are authoritative; this document describes the rules around
them.
