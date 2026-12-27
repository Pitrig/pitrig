# ADR 0030: Addressable LED Peripherals, and a Board With No Display

Status: Accepted. Fills the `hardware` section
[ADR 0024](0024-separate-configuration-documents.md) reserved, answers the
question [ADR 0002](0002-display-driver-boundary.md) left open about authoring
for a display-less board, and relocates the resolver
[ADR 0017](0017-conditional-widget-styling.md) said a second consumer would
reuse. The Decision below states the current rules; the amendments record, one
schema at a time, how they were reached.

## Context

The vision names LED modules as a device class Pitrig exists to support, and
the architecture has recorded LED strips and matrices as owed components since
it was written. Everything around them was already built: the `modules` document
and its `hardware` section were parsed, validated, stored, key-checked, mirrored
into TypeScript, given an error token and a workspace page — all of it only to
reject a non-empty value until a peripheral had a driver.

Two shapes were available for what drives the lamps. SimHub's Arduino support —
the thing sim racers already know — composes a picture from a stack of effects,
each covering a run of lamps, where a later effect overwrites the lamps it
covers. The dashboard's own styling rules do the opposite: an ordered list where
the *first* match describes the widget and the rest are skipped.

## Decision

**One peripheral list, discriminated by `type`.** `hardware` is an array of
devices, each naming a `type` the firmware has a driver for. `rgb_strip` and
`rgb_matrix` are the only kinds so far; buttons and encoders become further
values of that enum rather than further sections. A type the firmware does not
know is rejected rather than ignored, so a document authored against newer
firmware fails loudly on an older board.

**A device is a pin and a shape.** `rgb_strip` is a data pin and a `count` of
lamps, optionally with `segments` — straight runs of a `count` in a `direction`,
in wire order — describing how it is mounted; firmware validates the runs and
reads them for nothing else, since a chain is clocked out in wire order whatever
shape it is bent into, and the configurator bends its previews to match.
`rgb_matrix` is a data pin and a grid of `width` by `height` — sixteen on a
side at most — with the `order` its rows are wired in, the `origin` corner the
data line enters, and a quarter-turn `rotation_deg`. They are *separate
devices, not segments of a shared chain*. Daisy-chaining several panels onto one
line would save pins, and an earlier draft did exactly that; it was dropped
because a chain makes every device's lamp numbering depend on what sits before
it, so inserting a panel renumbers every layer after it, and nothing on a WS2812
line can be asked what it is. Separate devices make each one's numbering start
at zero and answer only to itself. The price is a pin and a transmit channel
each, which caps a board at four devices, because four is how many RMT transmit
channels both the ESP32-S3 and the ESP32-P4 have. The device's `brightness` is
the one brightness: a layer has none of its own, because per-layer scaling
multiplied every colour choice by a second axis nobody asked for. Its
`color_order` is the order the lamps read their colour bytes in, `grb` unless a
strip wants another.

**Effects stack, and the layer that lit last wins a shared lamp.** This is
deliberately the opposite of a widget's styling rules, and the reason is that
the two answer different questions. A widget resolves *one* appearance for one
object, so the first matching rule is the answer and evaluation stops. An
output composes a *picture* out of several things being true at once — shift
lights and a yellow flag and a pit-limiter flash are not competing descriptions
of one lamp, they are layers over a device. Overwriting is what lets a flag be
authored without knowing what sits under it, and time decides who overwrites:
the render pass paints from the oldest activation to the newest, so the layer
whose gate just came true is the news, while layers that came up in the same
frame — every `always` layer — keep authored order. A document that gates
nothing therefore reads as the array says.

**A layer covers lamps, or pixels.** On a strip a layer lists `parts`, up to
sixteen runs of `from`, `count` and `reversed` in wire order, none meaning the
whole strip. `layout` joins them end to end into one line in the order they are
listed, or paints the whole effect in each part at once, which is how one layer
flashes the flags at both ends of a wheel. `mirrored`/`inverted` are one
`Direction` over that line or over each part — plain, inverted, mirrored, or
mirrored from both ends closing on the middle, which is the fourth direction a
rev bar wants. On a panel it names pixels with
`panel_mask`, four to a hexadecimal digit, because wire order on a serpentine
panel is not a shape anyone can see; the layer works over the smallest box
holding the chosen pixels, the mask clips inside it, and an empty mask means the
whole panel. Underneath, a strip is a matrix one row tall and `Surface` walks a
box, or the parts in their order.

**The value pipeline is reused unchanged.** An effect binds telemetry through
the same `ValueSourceConfiguration`, maps it through the same `ValueRange`,
lights lamps through the same `IndicatorSegment` thresholds the on-screen
indicator uses, and colours them through the same `ColorStop` ramp.

**A gate waits for several fields, or for a moment.** Each rule of a gate reads
the layer's `condition_source`, or a `binding` of its own with a switch-off
margin in that field's unit, and `condition_match` lights the layer on any of
them or only on all. A rule with an `event` compares nothing: it holds on the one
frame its field changed, rose or fell, so it needs a `hold_ms`, and the first
value after silence is where the field starts rather than a change. A better lap,
a place won and a new incident light lamps that way without a field of their own.

**Layers form groups.** `led_groups` names up to sixteen groups for every output
of the document. A layer joins one by its `group`, and paints while its own gate
and its group both hold. A group has a switch and rules of the same kind, so a
whole scene waits for one rule instead of one in each layer.

**A profile chooses among the groups.** `led_profiles` names up to eight, and a
group's `hidden_profiles` is a bit mask of the ones it stays dark in; a layer
without a group shows in all of them. The board holds the active profile: it
starts with `fallback`, also when these settings change, and the button action
`next_led_profile` goes to the next one ([ADR 0038](0038-pc-buttons-drive-the-board.md)).
Which profile a game, or one car in it, calls for stands in `choices`, which the
board does not read: only the PC knows the car, so the plugin sends the number
they give as the system field `input.led_profile`. A number that changes or comes
back sets the profile and none keeps it, so the button's choice holds until the
game or the car calls for another profile, or the game starts again.

**A layer's colour may answer telemetry, and its ground with it.** `color_rules`
is a bounded **first-match** list of `op`/`value`/`color`/`background_color`/
`blink_ms`/`hold_ms` over the layer's `condition_source` — the one place a layer
resolves rather than composes, because a rule describes one layer's appearance
the way a widget's styling rule describes one widget. `color` repaints what the
layer draws: the ink of `text`, the colour of `solid` and `animation`, the fill
of a `gauge` with no ramp, and every lit pixel of a `sprite` except black, which
is the unlit lamp by convention. `background_color`, on the layer or on a rule,
fills the lamps the layer covers before it draws, and a blink takes away only
what is drawn over it: a black ground is how a flashing warning hides the shift
lights under it, and a layer without one stays an overlay. `background_everywhere`
lets that ground reach every lamp of the device, so an opaque layer on a panel
also hides what lies in the gaps of its shape. Colour rules read
`condition_source` alone: the validator requires it when the gate is
`conditions` or a colour rule is there, rejects it otherwise, and rejects a rule
that paints nothing. A rule's `hold_ms` keeps it applied after it stops matching and its
`blink_ms` takes over from the layer's while it holds; a rule carries no
`hidden`, because that would be a second gate wearing the clothes of a
description.

**The resolver became a service.** `platform/dashboard/conditions` moved to
`services/value_conditions` under the namespace `pitrig::conditions`. A module
may depend on a service but not on platform code, and the resolver's real
dependencies were only the configuration contract, telemetry and
`number_transform`. Call sites are unchanged: unqualified `conditions::` still
resolves from inside `pitrig::dashboard`.

**Artwork travels in the document, and is drawn in the configurator.** A sprite
is palette-indexed at four bits a pixel — an eight-by-eight frame is sixty-four
digits — so a whole icon set is a few kilobytes and fits inside the `modules`
payload, raised from 1 KB to 32 KB and later to 64 KB: no new partition, no `erase-flash` over a
cable, no fourth asset kind, and a saved configuration that carries its own
artwork. The last palette digit is the clear ink, so a picture leaves the layers
under it visible. The Pictures page draws them — pixels, frames, palette,
playback through the real painter — and `sprite_loop` walks a sprite's frames on
the layer's own timebase, one every `speed_ms`, while `sprite_frame` still means
one held frame, and `sprite_scaled` maps a bound value through the layer's range
onto the frames. A strip carries pictures one row tall and as long as the strip,
played from the first lamp of the layer's parts in its direction: that is the
hand-drawn animation, drawn on a frames-by-lamps grid. There is no import: a
picture this size is drawn faster than it is sourced.

**Text uses a compiled bitmap face.** The faces — `regular_4x6`, `bold_4x6`,
`regular_6x8`, `bold_6x8`, named by the pixels a glyph occupies and its weight
— are generated from `fonts/led_bitmap_font.json` into both the firmware table
and the configurator's preview, and carry only the digits, `N` and `R`: a gear
readout is what a panel this small can spell legibly. `lettering` sets them aside
for one of two faces of capitals, `capitals_3x5` and `capitals_5x7`, for a short
word or a field that is text. TinyTTF at eight pixels is
unreadable, and the board that most wants a matrix is the one with no display to
install a font package for.

**A board declares its free pins.** `ValidationContext` grows the list of pins
the board leaves free, and an authored pin is checked against it — the same
shape as the exact-match UART rule. A board that publishes an empty list refuses
every LED output, which is the honest state for a connector not yet verified.

**A board with no display carries no dashboard.** `esp32s3_devkit` is the first
board whose descriptor names no panel. A `dashboard` section on such a board is
rejected rather than quietly ignored, because an author who wrote one meant it
to be drawn somewhere.

**There is no status light.** The board-declared single lamp this ADR once
carried — `BoardDefinition::status_led`, the `PITRIG_STATUS_LED_*` Kconfig
choice and the `platform/status_light` component — is removed. It reported boot,
safe mode, telemetry silence and upload progress on a board with no screen, and
it cost an RMT transmit channel for the whole boot, which is a quarter of what a
board can drive. Every lamp a board lights is now a configured output, and the
recovery surface composes none of them: a board with no screen says nothing
until a host attaches.

**One task, sixty frames a second.** The module owns a FreeRTOS task that
repaints every output on a fixed tick and feeds the watchdog, so none of its
work runs on a transport read task, where blocking would stall telemetry for
every widget as well. Its one event is the LED control event, through which
buttons dim or switch off the outputs; the handler only stores the two values.
The `telemetry_idle` gate reads the arrival timestamp the telemetry state
service keeps (ADR 0005).
A dropped frame is dropped, not caught up: `xTaskDelayUntil` returns at once for every deadline
already past, so a task starved for a tenth of a second clocked out six chains
back to back and lamps lit at random; the loop re-seeds its cadence when it
finds itself late, and the RMT channel takes a raised interrupt priority.

**A `modules` apply leaves the dashboard alone.** Applying that document no
longer falls through to the full recompose, which destroys and rebuilds the
dashboard; live apply fires on a 250 ms debounce while a slider is dragged, so
the screen would have strobed. It restarts `rgb_leds`, and the controls only
when their bindings changed, which is sound because `modules` owns only
`hardware`, `led_groups`, `led_profiles`, `inputs` and the `fields` and `labels` it
reads. A `dashboard` apply restarts the lap timer on the same principle, and only
when the document starts or stops using it.

## Consequences

- Documents authored against an older schema are refused rather than migrated,
  per ADR 0024; the configurator migrates its own saved files, because a file
  it wrote is a file it can read. Schema 21 also renamed `SlotCondition` to
  `ValueCondition`, which changes no JSON key.
- Four devices is the ceiling, because each takes a pin and an RMT transmit
  channel and that is how many both chips have. Every board admits four,
  the DevKitC-1 included.
- `ApplicationConfiguration` grows about 160 KB for the peripherals, doubled by
  the active/scratch pair, and lives in external RAM: 586,936 bytes with
  forty-eight layers a device (400,892 at schema 24, 389,628 before
  `color_rules`; 414,204 before the sixteen-pixel side, which took 192 bytes off
  every `LedEffect`).
- The frame buffers are sized by the configured devices and allocated when the
  module starts: working and shadow colour bytes prefer external RAM, the wire
  bytes are internal DMA-capable, and a board that drives no LEDs allocates
  nothing. They only grow: a restart that needs no more reuses them, and they
  are not freed when the module stops. The frame task, its 6 KB internal stack
  and the layer stores sized for four devices are made on the first start and
  kept (ADR 0008).
- The preview in the configurator is a second implementation of the painters,
  kept in step by mirroring the firmware's painting code line for line; there
  is no automated lamp-for-lamp comparison. Playing a picture or a layer goes
  through the same `paintOutput` the layers use, so it is not a third, and
  `led-compose.ts` mirrors the gate, the hold and the order by activation of
  `rgb_frames.cpp`, so the Modules page composes every layer as the board does.
- Indexed sprite colour means a sprite cannot fade; a frame is a lookup, not a
  gradient. Animation belongs to the `animation` effect, which is not indexed.
- A board that declares no free LED pins can carry no LED output at all. Every
  board declares some today — five pins on the 4848S040, eleven on the
  JC1060P470C, ten on the T-Display and sixteen on the DevKitC-1.
- **Releasing an output darkens it first.** These lamps latch the last frame
  they were sent, so `led::Output::close()` transmits an all-zero frame and
  waits for it before releasing the channel — without which a `modules` apply
  that moves a device to another pin leaves the old pin lit beside the new one.
- Resolving an overlap by activation time costs one stable insertion sort of at
  most forty-eight indices a frame and a second telemetry read per layer, since
  the gate pass runs before the order is known.
- The configurator's layer library (single items, sets, rev bars and colour
  schemes) is configurator data: each choice expands to plain `LedEffect`
  entries over the contract above, generating artwork into `sprites` on a
  matrix — a moving picture takes as many frames as the 1024-digit budget
  holds, sixteen of eight by eight or four of sixteen by sixteen — and the
  firmware knows nothing of them. With no game attached, a
  played layer holds each colour rule's threshold in turn and cycles a gear
  readout through `R`, `N` and 1 to 9, and the whole device is driven by a
  simulator built from the values its layers read; none of it reaches the
  board.

## Amendments

**Schema 22 — arrangement, one brightness, masks, faces, playing sprites.**
`segments` on a strip; `LedEffect.brightness` removed; `mirrored` and
`inverted` folded into one `Direction`, because inverting a mirrored layer
mapped the set onto itself and the freed combination is the fill that closes on
the middle; `panel_mask` for a layer on a panel; faces renamed by glyph size and
weight and cut to the digits, `N` and `R`, which took each table from fifty-nine
entries to thirty-five, with bold drawn rather than derived because smearing
closes the counters at four columns; `sprite_loop`. The configurator numbers
lamps from **one** while `from` stays zero-based, and draws a turn in a strip's
segments as a diagonal step.

**Schema 23 — sixteen on a side.** `kMaximumMatrixSide` became 16, not 32. The
old bound was half unusable — a square at thirty-two is 1024 lamps and an
output is refused above 512 — and `panel_mask` is sized from it, so the change
returned 48 KB of external RAM across the active/scratch pair. Capacity follows
area: 64 digits cover any 256-pixel panel, so an eight-by-thirty-two panel is
refused only by the side bound, which is the line to move if one is ever
wanted. Narrowing a public range is a breaking change, hence the bump.

**No schema change — pictures are drawn.** This reversed the schema-22 position
that sprites arrive only with a profile: a panel is mounted to show something
its owner chose. The editor stays inside the validators — a palette is capped at
fifteen colours so `f` always means clear, frames per picture are
`floor(1024 / area)` capped at sixteen, growing a picture trims its frames,
renaming one retargets every layer that draws it, removing frames clamps each
layer's `sprite_frame`, and removing an ink remaps the digits above it — so an
editor action can never make the document unsaveable.

**Schema 24 — a six-pixel face, colours that answer telemetry.**
`regular_5x8`/`bold_5x8` became `regular_6x8`/`bold_6x8`, redrawn: five columns
closed the round digits and left bold a single column to thicken into.
`color_rules` arrived as described above; the document grows twenty bytes a
rule, four rules in each of a hundred and twenty-eight layers.

**No schema change — an overlap is resolved by when a layer lit.** "A later one
wins" had meant later in the authored array, which is a poor proxy once layers
are conditional: the flag that just came true could sit under a layer showing
for ten minutes, and the only fix was reordering a list whose order is invisible
until both conditions hold at once, on track. The timestamp is
`EffectState::started_us`, which the gate already kept as the animation
timebase, so no new state was added. The preview plays several layers at once,
in the order they were pressed, and the board preview applies that set over
`@PR:APPLY`.

**Schema 27 — lamp sets, strip pictures, a switch-off margin, five motions.**
`from` and `count` gave a layer one run, so the same flag at both ends of a
wheel was two layers kept in step by hand — fourteen of the first board's
twenty-four. `parts` replaced them, with `layout`, `reversed` and a
configurator action that merges layers differing only in their lamps into one
layer each, lamps in `each` layout so nothing changes how it looks. Pictures
came to strips, and with them `sprite_scaled`. A gate gained `hysteresis`: that
board's limiter at 94 % of the maximum revs sat just under a car's shift point
and flickered as the revs hovered across it. `LedAnimationKind` gained `comet`,
`theater`, `sparkle`, `strobe` and `bounce`, sized by `span`; sparkle scatters
its lamps with the same integer hash on both sides, so the preview and the
board agree. The configurator migrates `from`/`count` itself, and connects to a
board whose firmware reads an older schema: it reads and edits that board's
documents, migrated, and refuses to write them until the firmware is updated,
since the firmware page is how that board gets there.

**No schema change — a blink keeps its ground.** The dark half of a blink used
to skip the layer whole, ground included, so the shift-lights preset's flashing
limiter uncovered the full bar under it half the time. The ground is now laid
before the blink is decided, in the firmware and the preview alike, and the
presets give their flashing layers a black one. No bundled template had a
ground and a blink together, so none of them changes how it looks.

**Schema 29, version kept — pictures fade, a panel's rainbow runs diagonally.** Sixteen
frames is all an eight-by-eight picture holds, so a flag that crosses the panel
moves almost a lamp a frame, and at 110 ms a frame that reads as steps. The
optional `sprite_blend`, on unless a layer turns it off, fades each looping frame
into the next on the 16 ms LED clock; a pixel clear in either frame changes half
way instead. On a panel the rainbow takes its hue from the diagonal, `x + y`,
rather than from the row-by-row lamp order, flowing from the top left, back with
`inverted` and from the middle diagonal with `mirrored`; strips are unchanged.
Every rainbow gives each of its six colours, and each quarter of the hue
between two of them, the same share of the turn, and crosses a share at an even
pace in OKLab after the lamp gamma, so no colour or blend is wider than another
and nothing pauses. The colours are a WS2812B lamp's: the datasheet's middle
dominant wavelengths, 622.5, 523.5 and 466 nm, on the CIE 1931 locus, at its
middle intensities, 405, 690 and 190 mcd. Spaced by OKLab distance alone, the
first version, blue took twice its share and the yellow-green blend half of it.
A stored document lacking the field fades, and only a layer that turns it off is
refused by an earlier firmware and configurator.

**Schema 29, version kept — several fields, moments, groups, soft edges, letters.**
Until then a layer watched one value, so "the brake at speed" needed a field made
for it, no lamp could answer a value that had just moved, and switching a scene
off meant every layer of it. The gate gained rules with their own field, `condition_match` and
`event`, and the document `led_groups`, all described above. `fade_ms` brings a
layer up over what lies below it and lets it go the same way, `partial_lamp`
lights the last lamp of a gauge as far as the value reaches into it,
`frame_times` holds single frames of a picture longer, and `color_order`,
`lettering` and `background_everywhere` came with them. Each is an optional property whose default keeps the
earlier picture lamp for lamp, and never a new value of a property an earlier
release knows: an earlier configurator calls an unknown property the work of a
newer Pitrig and leaves the board alone, but takes an unknown value for damage.
An earlier firmware refuses a document that uses any of them. Text alone looks
different without a property: a letter with an accent is drawn as its plain
letter, where it used to be left out.

**Schema 29, version kept — forty-eight layers.** A full set of flags and warnings
beside a rev bar took all thirty-two. An earlier configurator takes a longer
`effects` list for damage too, so a board's document and a saved file with one
carry the outputs in `more_hardware` instead of `hardware`; the configurator and
the board read both lists into one. The sixteen more layers take about 144 KB of
external RAM, because the active and the scratch configuration and the module's
own copy each hold them for four devices.

**Schema 29, version kept — twenty pictures.** Eight were too few for a set of
animated flags on a sixteen-by-sixteen panel, which takes all twenty. They take
about 164 KB of external RAM. Such a set is 37 KB of JSON, so the `modules` bound
went from 32 KB to 64 KB, which takes 32 KB more for the buffer that holds every
document at once; the partition still holds each at its bound. An earlier
configurator takes a document past its bound for damage, but counts only the keys
it knows, so more than eight pictures or a long document move the outputs to
`more_hardware` too. An earlier firmware refuses such a document, and the
configurator offers the update.

**Schema 29, version kept — profiles.** Showing other lamps in another game meant
saving another configuration. `led_profiles` and a group's `hidden_profiles` are
new optional properties. The button action is a new value of a property an
earlier configurator knows, so its bindings travel in
`dashboard.controls.more_bindings`, for the reason `more_hardware` exists.
