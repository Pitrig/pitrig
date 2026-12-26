# Dashboard editor parity (Pitrig vs SimHub)

What the Pitrig configurator still cannot do that the SimHub editor can, and
what is excluded on purpose. This is a gap list rather than a plan; the items
accepted for work live in [roadmap.md](roadmap.md), and what the editor already
does is described in [device-configuration.md](device-configuration.md) and the
generated [configuration-schema.md](configuration-schema.md) rather than
repeated here.

## Gaps

### 1. Widget types

Tables have the `table` widget ([ADR 0050](adr/0050-table-widget.md)), and the
track map needed no new kind of payload: the plugin repeats the outline as
pieces of one text field and packs every car's place on the lap into four
([ADR 0043](adr/0043-track-map.md)).

Every type needs an LVGL implementation, a compile-time descriptor per
[ADR 0015](adr/0015-widget-descriptors.md) and an entry in the schema. That is
firmware work; the configurator follows the generated contract.

Neither the table nor the track map needed a list on the link: `<id>;<value>`
addresses one scalar, so a table's rows are up to twelve packed text fields the
plugin sorts and fills. A runtime repeater, one row copied for every car in the
session, stays refused: widget instances follow the dashboard document and
change only when one is applied (ADR 0015), and a repeater would create and
remove them from telemetry during a race, for content read on a straight. A
twenty-car tower is the price.

### 2. Formulas and expressions over telemetry

Linear arithmetic and multi-field composition are covered by the `number`
transform and the ordered `sources` array
([ADR 0012](adr/0012-value-bindings-and-time-transforms.md)). An NCalc or
JavaScript formula on any property is a field of the author's own: SimHub
evaluates it and the board gets the finished value
([ADR 0055](adr/0055-own-fields-from-simhub.md)). Missing: conditional
expressions without SimHub.

An interpreter in the firmware contradicts the "no allocation in the periodic
path" rule, so the direction there is the one that produced `number`:
declarative bounded transforms. The shape is decided and owed an ADR — a fixed set of stateless
nodes (`min`, `max`, `clamp`, `abs`, two sources combined, and a threshold that
selects between two values), evaluated identically by the configurator so the
canvas agrees with the board.

Stateless is the whole of it: stint timers, counters, rolling averages and
best-lap memory stay on the PC, and `lap_timer` is the one stateful modifier
because it extrapolates rather than derives.

### 3. Conditional and animated styling

Threshold rules, colour ramps, gradients, hiding and blinking are all in the
contract ([ADR 0017](adr/0017-conditional-widget-styling.md)).

Animation curves and triggers are excluded rather than missing. LVGL's `lv_anim`
would cost nothing to reach, but an authored animation invalidates its widget on
every frame for as long as it runs, and the render skip that keeps a dense
dashboard at 60 fps is worth more than a fade. Motion comes from telemetry:
`dashboard.smoothing`, `blink_ms`, and a sprite frame read from a source. A
sprite sheet may also play its own frames ([ADR 0018](adr/0018-uploaded-image-assets.md)):
`sprite_loop` redraws the picture alone, not the widgets around it, so it is
meant for small ones.

### 4. Multiple screens and navigation

Up to four screens, swiped between and reachable by a tap
([ADR 0020](adr/0020-screen-navigation.md)), and moved by buttons and game
events ([ADR 0038](adr/0038-pc-buttons-drive-the-board.md)): a logical button —
a PC input the plugin forwards, or a key on the board itself — brings a screen or
a slot page forward, and the rules of `dashboard.controls` bring a screen forward
while a game event or a silent link holds. So the T-Display-S3, which has no
digitizer, reaches its second screen through its two keys or a PC button.
Buttons and encoders wired to a board are still owed
([ADR 0019](adr/0019-input-interface-and-touch.md)).

A dashboard says whether a move between screens slides or lands in one frame;
which of the two it is is the whole of the authored transition.

Missing: a per-screen or per-move transition, a duration for it, and vertical
navigation.

Buttons, switches and encoders wired to a board, and a button and a slider drawn
on the glass, are planned: a board is a controller as well as a display, and the
sim is meant to see it as a plain USB gamepad. That puts GPIO, the bus service
and the generalisation of `interfaces/input` on the critical path; the 32-button
HID descriptor of ADR 0029 already sends a board's own keys. Nothing analog is
planned — no potentiometers, no pedal or handbrake axes — so a control is a
button, a switch, an encoder, or a touch widget.

### 5. Graphical assets

Uploaded images, sprite sheets and the `image` widget are in
([ADR 0018](adr/0018-uploaded-image-assets.md),
[image-assets.md](image-assets.md)); the device decodes nothing, so an image
arrives in the layout and at the size it is drawn at.

Missing: keeping an image in the format it was authored in — a PNG or an SVG
the device decodes and scales itself, so one upload serves every size and a
layout transfer carries it. That is the opposite of the decision ADR 0018 took,
and needs its own.

An indexed palette is excluded rather than missing: LVGL expands an indexed
image to ARGB8888 a line at a time on every repaint and cannot hand it to the
P4 accelerator, so it would trade frames for storage that compression already
gives back.

### 6. Editor UX

Nothing structural is missing; what is left is polish — keyboard sibling
navigation (`Tab`, `Enter`) and a search over the layer list. Both are pure
configurator work: no schema and no firmware change.

Two deliberate divergences from SimHub are worth recording, because they are
choices rather than gaps. **Containers** are worked with the way they are in
Figma and Sketch, since SimHub has nothing to copy: its Dash Studio is one flat
component list per screen. So a click picks the outermost container,
double-click opens one, `Cmd`/`Ctrl`-click deep-selects, `Escape` walks back
up, and a widget joins a container by being dragged into it
([ADR 0021](adr/0021-widget-groups-and-slots.md)). And SimHub's **zoom slider**
sits under the canvas here rather than over it, in a status bar beside the
snapping switches: a panel over the display would cover the thing being judged.

Editor state — locks, hiding, grid, zoom — deliberately stays out of the
document: the validator rejects unknown properties, and a hidden layer is not a
hidden widget.

### 7. Preview values

The canvas draws the live stream whenever the [SimHub plugin](simhub-plugin.md)
answers. The plugin sends the configurator the telemetry over a local socket;
while the configurator holds the board it goes in the middle of the link,
forwards every byte to the board unchanged, and decodes the same bytes on the
way past ([ADR 0034](adr/0034-configurator-telemetry-bridge.md)). Taking the stream is
what lets a dashboard be adjusted while a session runs, which one process owning
one link otherwise forbids. Asking the board was never an option — `@PR:` has no
command for reading values.

With the bridge stopped, every source reads unavailable, so each one draws its
own placeholder, exactly as the board does before its first telemetry line; an
`unavailable_text` appears once a running stream leaves the widget without a
value. That is a state the dashboard really has rather than a stand-in for one,
and it is the state a hiding rule exists for. What it costs is that
conditional rules and the colour ramp cannot be seen reacting: no reading means
no rule matches, so the canvas shows the authored appearance and an indicator
shows its unlit lamps.
Inventing a value silently would be worse — a signal the game never sent, judged
as though it had.

Geometry and assets are already mirrored: the canvas lays out the way LVGL
does, measures strings with the face the board rasterizes, and draws an image
from the converted bitmap. What remains is the rasterizer — the browser hints
and antialiases differently from LVGL's TinyTTF, so the preview matches the
board's layout rather than its pixels — and an *imported* face or an image
uploaded on another machine, which fall back to a stand-in face and a named box.

Three gaps remain against a running board even with the stream:
`dashboard.smoothing` and the track map's cars glide between packets on the device
while the canvas steps; `session.lap.current_time` is extrapolated on the device and
only sampled here; and a graph plots no data on the canvas, only its frame and one
faint line per trace at a fixed height, whatever its range, `point_count`,
`sample_interval_ms`, `sweep` and the stream, while the board plots each trace's
history.

Missing, and much cheaper than the bridge was: a value the author sets by hand on
any source, held until it is cleared and overridden by the stream when one
arrives. It needs no port, no SimHub and no board, so it is what makes a rule, a
ramp and an `unavailable_text` checkable offline. A value the author types is not
an invented signal — it is theirs, they know it is, and it is the only way to see
a rule fire with nothing plugged in. Unset stays the default, so the canvas still
shows the unavailable state unless the author asked for something else.

### 8. Templates and portability

A dashboard moves between boards in one action and a new one starts from a
template library, scaled by keep-proportions or stretch-to-fill
([ADR 0023](adr/0023-dashboard-templates-and-layout-transfer.md)).

Missing: **reflow.** Neither fit rearranges anything, so a layout that wants a
different arrangement on a differently shaped display is hand work. Image
assets do not follow a transfer either — the board draws a bitmap at the size it
was uploaded at ([ADR 0018](adr/0018-uploaded-image-assets.md)) — so the report
names each one and the size it now needs. A dashboard, and every template in the
library, travels as one file with its images and fonts
([ADR 0041](adr/0041-dashboard-files.md)). Also missing: saving a single screen
on its own.

### 9. Style details

Bold and italic are separate families, because a family is uploaded as a single
face file.

## Deliberate limitations

Rotation, shadows and auto-fitting text to its box are excluded by decision
rather than deferred. Only `lv_image` can rotate and doing so disables the PPA on the ESP32-P4, so a rotated image is
prepared during conversion; a shadow is a per-frame blur in direct mode; and
auto-fitting fights glyph pre-warming ([ADR 0010](adr/0010-uploaded-font-assets.md)),
so a widget reports the size it needs instead.

Transparency is in the colour, as SimHub writes it: `#AARRGGBB`, alpha first.
The board keeps 255 minus alpha in the top byte, so `#RRGGBB` stays solid and
only a fully clear white meets the `kTransparentColor` sentinel, which reads as
"not set" ([ADR 0017](adr/0017-conditional-widget-styling.md)). The graph's
raster and a track map's background stay solid.

The bounded caps — per widget type, per source list, per modifier list, per
string — are embedded-system limits rather than unfinished work. Their values
live in [configuration-schema.md](configuration-schema.md), which is generated
from the contract, and are deliberately not repeated here. Neither the 192 KB
payload nor internal RAM is what bounds them any more: widget state lives in
external RAM ([ADR 0026](adr/0026-ui-memory-in-external-ram.md)), so raising a
particular cap is a decision about frame time, answered by applying the document
and reading `render_us` back over `@PR:DIAG`.

## Recommended order

The remaining items are tracked in [roadmap.md](roadmap.md). The order worth
doing them in: the bounded value nodes first, which more remaining items wait on
than any other; then repeated structures; and last images that
survive a move together with reflow in the transfer.

This document covers the editor. The wider comparison — what SimHub is besides
Dash Studio, and what it feeds a dashboard with — is not a parity list, because
the answer is not to copy it: the source becomes a first-party plugin, opponents
arrive as bounded rows the plugin sorts rather than a list of every car, and
haptics, motion and ShakeIt stay on the PC. Those are roadmap Phase 7 and
Phase 8.
