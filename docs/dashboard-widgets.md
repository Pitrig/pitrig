# Dashboard widgets

The semantics of the `dashboard` document: screens, containers and slots, the
widget types and their sources, captions, conditional styling and colour ramps.
The property table, defaults and bounds are the generated
[configuration-schema.md](configuration-schema.md); the documents themselves,
their presence rules and authoring are in
[device-configuration.md](device-configuration.md).

## Screens and widgets

A dashboard owns a bounded `screens` array of up to four screens, and the driver
swipes between them on a board with a touch panel — one swipe moves one screen,
however far the finger travels, because the swipe that moved the screen owns the
rest of that press. Each screen carries its own `id`, `background_color`, and an
ordered `widgets` array discriminated by a `type` property. Every widget also
carries a stable `id`. A screen's `id` is what a `goto_screen` action names, so
it is worth setting to something the dashboard means rather than leaving as the
generated default. A screen with `in_loop: false` stays out of the order swipes
and next or previous screen move through: a swipe on it does nothing, and only a
screen rule, a `goto_screen` tap, a show or hold screen button or the return home shows it,
which keeps an idle screen out of reach mid-race. While a screen rule shows it, screen buttons choose the
screen underneath, which appears when the rule ends. The first screen and the home screen stay in.

`dashboard.shared_layers` holds up to four widget trees that several screens
draw (ADR 0048, shared layers). A layer names its screens in `screens`, each
with an optional `x` and `y` offset, and carries a `widgets` array like a
screen's, with at most 64 at its top level. The board composes it once and draws
it above the widgets of every screen it names, never below them. Its widgets
count once against the pools and the payload, and a slot on it is one slot, so
its page and its control bindings are the same on every screen. A layer's id is
never a screen's, and taps and screen rules name screens only. While screens
slide the layer stays still, and a layer that another screen shows elsewhere or
not at all jumps or disappears when the move starts.

`dashboard.transition` says how a move between screens is drawn, and applies to
every move whether a swipe or a tap asked for it. `slide` is the default and is
the horizontal animation a swipe reads as; `none` replaces the screen in a
single frame. The animation draws the screen being left as well as the one
arriving, for every one of its frames, so it costs more than either screen does
at rest — a screen filled with widgets is where that is felt, and `none` is the
answer for a dashboard that would rather arrive than travel. It is one setting
for the dashboard rather than one per screen, because a per-screen answer would
only hold in one direction.

`dashboard.smoothing` says whether a mapped value moves between the packets
that carry it. `off`, the default, draws each packet as it lands, so a feed
slower than the panel steps. `interpolate` glides from the value shown to the
packet just received so as to arrive exactly when the next one is due:
continuous motion with no overshoot, one telemetry period behind — 16 ms at
60 Hz, 50 ms at 20 Hz. `predict` keeps moving at the rate the last two packets
showed and folds the error the next packet reveals into the period that
follows: nothing behind on average, and a reversal overshoots by up to one
packet's worth of motion. The period is measured on the device per field, so
`fast` and `normal` fields each glide at their own pace, and a pause longer
than 250 ms between two packets of a field is drawn as a jump, which is why a
value that changes on events — a lap count, a best time — never glides. It
reaches bars, arcs, needles and text sources with a `number` transform, and
only sources without a modifier; conditions, colour ramps, captions, slot
triggers and indicators read the packet itself, because a threshold wants the
moment rather than the motion. A graph trace glides whatever the setting says.
Every widget on the same field shares one follower, and a widget that follows
redraws every frame while its value moves
([runtime-performance.md](runtime-performance.md#what-a-frame-costs)).

A **shape** widget may hold widgets of its own, which makes it a container. The
geometry of the widgets inside it is relative to its box, and they nest up to
four levels deep. A container performs no layout — it is a parent and a
rectangle: its own border and padding do not move what it holds, so a child at
the origin sits on the container's top-left corner rather than inside its
frame. It is a widget first, so it draws its own frame, stacks among its
siblings and can take a tap like any other; the shape you would once have put
behind a group is the container now.

**A container clips its children unless it says otherwise.** What a container
holds is drawn inside it, and a widget that reaches past its edge is cut off
there. `clip_children: false` draws the overhang instead, which is what a caption
straddling a child's top border needs. A container's own border and caption are
never cut by its own clip: the device draws both on the *parent*, so they belong
to the box above.

Geometry itself is not bounded by the container either way. The only box refused
is one that falls entirely off the display; a widget the clip hides is still in
the document, still selectable in the editor, and drawn again the moment the
property is turned off.

| Container property | Shape | Meaning |
| --- | --- | --- |
| `widgets` | array ≤32 | Widgets parented to this shape, placed relative to its box. |
| `clip_children` | bool | Cuts those widgets off at this box. Omitted means it does; `false` draws them where they land. |

A **slot** widget is an area of a screen that switches what it shows. It holds up
to eight `pages`, one of which is visible; the widgets on a page are placed
relative to the slot's box, exactly as a container's children are. A slot draws
nothing at all — a background, border, radius, caption or styling rule on one is
rejected rather than ignored, so a plate behind the area is an ordinary shape
under it. A slot is authored directly on a screen and never inside a container,
which is what keeps composition to one build pass per widget type.

Tapping the slot cycles the pages that are `in_loop`. A page with a `trigger` is
raised over the loop while its event lasts, and then the slot returns to the loop
page that was showing. While an event is up the tap does nothing. When several
pages are triggered at once the earlier one in the array wins, so page order is
priority. See [ADR 0021](adr/0021-widget-groups-and-slots.md).

| Slot property | Shape | Meaning |
| --- | --- | --- |
| `pages` | array ≤8 | Pages this slot switches between, in priority order. At least one must be in the loop. |
| `clip_children` | bool | Cuts the widgets on every page off at the slot's box. Not an appearance — a slot still draws nothing — so it is accepted where a background or a border is refused. |
| `home_after_ms` | 0..600000 | Time without a tap or a button working on this slot after which it goes back to its first loop page. 0 never does. |

| Page property | Shape | Meaning |
| --- | --- | --- |
| `widgets` | array ≤32 | Widgets on this page, placed relative to the slot's box. A page costs no nesting level, so they sit one below the slot — exactly where a container shape's children would. |
| `in_loop` | bool | Included in the sequence a tap cycles. Omitted means it is; `false` leaves it reachable only by its trigger. |
| `loop_while` | bool | Keeps a loop page in the tap sequence only while one of its rules over `source` holds, and the slot moves on when it is showing: a page for data a game does not send drops out. Needs `in_loop`, no trigger, a source and a rule; another loop page without it must remain. |
| `trigger` | `none`, `value_changed`, `conditions` | How telemetry raises this page. `none` needs no source, rules or duration unless `loop_while` uses them, and carrying any other is rejected. |
| `source` | object | Telemetry binding the trigger watches. Required by both triggers. |
| `conditions` | array ≤4 | `op`, `value`. First match raises the page. For `trigger: conditions` only. |
| `duration_ms` | 0..10000 | How long the page stays up after its event fires. Required by `value_changed`; with `conditions`, 0 holds the page only while a rule matches. |
| `duration_from` | `rule_end`, `rule_start` | Where a `conditions` page counts `duration_ms` from. `rule_end`, the default, holds the page while a rule matches and for `duration_ms` after. `rule_start` holds it for `duration_ms` from the moment a rule starts to match, takes it down then even if the rule still matches, and raises it again only after the rules stop matching and match again. `rule_start` needs `trigger: conditions` and `duration_ms` above 0. |
| `change_step` | ≥ 0 | What `value_changed` counts as a change: the value divided by it and rounded must move, so 1 watches whole degrees. 0, the default, counts every change. |
| `dismiss` | `next_event`, `timed`, `session` | How long a raised page stays away once a button dismisses it: until its trigger fires anew, for `dismiss_ms`, or until the board restarts or a session starts again. |
| `dismiss_ms` | 0..600000 | How long a `timed` dismissal lasts. Required by `timed`, rejected by the others. |

`value_changed` raises the page whenever the watched value differs from the last
one seen, which is what makes a momentary aid such as ABS or traction control
readable without naming a threshold. The comparison is exact, so it suits
booleans and discrete levels rather than a float that drifts. The first reading
is what a change is measured against rather than a change in itself, so a slot
does not flash its alerts at startup. While a screen is hidden its slots do not
watch their pages; when it shows again they start from the values of that
moment, so what happened while it was hidden raises nothing.

These rules are deliberately separate from the styling `conditions` every widget
has: which page a slot shows and how a widget is painted are different questions
about different fields.

Every widget may carry one `action`, and a tap on it navigates. Thirty-two tap
targets across the dashboard is the bound.

| Action property | Shape | Meaning |
| --- | --- | --- |
| `type` | `none`, `next_screen`, `previous_screen`, `goto_screen` | What the tap does. Omitted leaves the object refusing input. |
| `screen` | string | Target screen `id`, for `goto_screen` only. The other types name no screen, and one that does is rejected rather than ignored. |

An empty transparent shape with an action is an invisible rectangle that takes a
tap — that is how a corner of the screen becomes a back button without a widget
to press. A slot already spends its tap on cycling its pages, so carrying both is
rejected; a widget with an action on one of its pages consumes the tap and the
slot does not cycle. See [ADR 0020](adr/0020-screen-navigation.md).

PC buttons act through `dashboard.controls`: each binding names a logical button
from 1 to 16 and one action — the screen and page steps, a screen or page while
the button is held, home, dismissing a raised page, display brightness by a tenth
(remembered across restarts) and LED brightness or all LEDs off (until the next
restart). A step repeats after 400 ms and then every 150 ms when the binding asks
for it. The multi-position switch brings up page N of the slot it names, rules
bring a screen forward while a comparison over a telemetry value holds — or, with
`trigger: telemetry_idle`, while no telemetry has arrived for 2 s or none since
start — and `home_after_ms` returns to `home_screen` after a while with no screen
change. Which
PC input is which logical button belongs to the modules document's `inputs`. A
styling rule, a slot page or a screen rule follows one button with `bit_set` and
the button's number as its value, over `input.buttons`. See
[ADR 0038](adr/0038-pc-buttons-drive-the-board.md).

Widgets live in a dashboard-wide pool, one per type, and a screen names them by
reference — so a cap is a budget across every screen rather than a per-screen
allowance. The production firmware supports these widget types:

| Type | Draws |
| --- | --- |
| `text` | up to three telemetry sources composed into one string |
| `shape` | a rectangle or ellipse; no telemetry of its own |
| `bar` | one telemetry source as a filled track, optionally from a configured origin |
| `arc` | one telemetry source swept around an arc, as a ring or a needle |
| `indicator` | up to 16 lamps, in a strip or around a ring, lighting as one source climbs its range |
| `graph` | up to three rolling traces over one plot, sampled on its own timer |
| `image` | an uploaded image, optionally tinted |
| `slot` | nothing of its own; an area that switches between its pages |
| `track_map` | the outline of the track being driven, with every car on it |
| `table` | rows of packed text fields drawn as columns, such as a standings table |

Each pool's cap is in [configuration-schema.md](configuration-schema.md) and is
not repeated here. Together they hold more widgets than either the payload or a
single screen can take: `kMaximumWidgetsPerScreen` is 255, the most a uint8 can
reference, so four screens share the pools rather than one screen exhausting
them.

Module lifecycle is derived from configured consumers. A `lap_timer` modifier
activates the Lap Timer module automatically; there is no separate root Lap
Timer object or dedicated Lap Timer widget.

A screen is the layout coordinate space for the widgets it owns. Every widget
placement uses absolute logical pixels:

```json
{
  "x": 16,
  "y": 16,
  "width": 72,
  "height": 72
}
```

The schema has no regions, region identifiers, anchors, or anchor offsets.

Example sparse configuration:

```json
{
  "board": "guition_esp32_4848s040",
  "dashboard": {
    "screens": [
      {
        "id": "main",
        "widgets": [
          {
            "type": "text",
            "id": "tc",
            "sources": [
              {
                "binding": "vehicle.aids.traction_control_level"
              }
            ],
            "placement": {
              "x": 16,
              "y": 16,
              "width": 72,
              "height": 72
            },
            "border": {
              "color": "#00E5FF",
              "width_px": 3,
              "radius_px": 8
            },
            "title": {
              "text": "TC"
            }
          }
        ]
      }
    ]
  }
}
```

Only the properties shown above are present in the project and public payload.
The text widget supplies its documented defaults for omitted padding, fonts,
colors, alignment, background, caption placement, and unavailable text.

Until a value arrives, a widget renders a zero through each source's own
transform, so a plain value reads `0` and a time value keeps its format with
every field zeroed, such as `00:00.000`. A gauge does the same with the number
rather than with the text: a bar, arc or graph trace with no value draws value
0 clamped into its `range`, so one whose range starts above zero rests at its
low end and a centred bar rests at its origin rather than at the range minimum.
An indicator with no value lights no lamp. Once the first telemetry line has
reached the board, a widget still without a value shows its `unavailable_text`
instead when it has one: before the feed starts nothing is missing yet, after
it a value the game does not send is. `unavailable_color` paints that text, or
the zero when there is none, over whatever a styling rule says, so a dim `—`
stays dim beside a value that turns red.

A text widget renders its `sources` in order and joins them into one string, up
to three of them. Each source is a telemetry field with its own modifiers and
its own transform, and the transform affixes are what separate one source from
the next, so no format string is involved:

```json
{
  "type": "text",
  "sources": [
    { "binding": "session.position", "transform": { "prefix": "P " } },
    { "binding": "session.participants", "transform": { "prefix": "/" } }
  ]
}
```

That widget reads `P 3/24`. One widget rather than three matters because a value
label is sized to its own text: neighbouring widgets would move the `/` every
time the position changed width.

A source with no value contributes the zero its own transform renders, so a live
source keeps updating beside a silent one, and `unavailable_text` appears only
while no source has a value at all.

The `binding` property of a source always identifies the canonical telemetry
field. An ordered modifier pipeline may change the typed value before its
presentation transform:

```json
{
  "binding": "session.lap.current_time",
  "modifiers": [
    {
      "type": "lap_timer"
    }
  ],
  "transform": {
    "type": "time",
    "format": "duration_ms",
    "prefix": "LAP ",
    "suffix": ""
  }
}
```

The `lap_timer` modifier accepts only the unsigned
`session.lap.current_time` binding. It preserves the numeric millisecond type
while applying smooth local progression, correction, lap restart detection,
and a fixed one-second stale-telemetry timeout. Its presence activates the
module automatically. The current implementation allows at most one Lap Timer
modifier across the dashboard.

Text widgets support the optional `time` transform:

- `duration_ms` accepts unsigned milliseconds and renders `MM:SS.mmm`;
- `clock_ms` accepts the same and renders `HH:MM:SS`, which is what a session,
  stint or fuel clock reads as — the same field as a lap, told over hours
  instead of thousandths;
- `signed_duration_ms` accepts signed milliseconds and renders `+S.mmm` or
  `-S.mmm`;
- `compact_duration_ms` renders `M:SS.mmm` without a leading zero, and `S.mmm`
  under a minute, so one format serves a lap and a sector;
- `lap_ms` renders `M:SS.mmm` and keeps the minutes under one, `0:12.770`, as
  SimHub dashboards write a lap;
- `compact_clock_ms` renders `M:SS`, and `H:MM:SS` from an hour;
- `signed_digits_ms` renders a delta in four digits whose point moves —
  `+0.214`, `+12.35`, `-123.5`, `+1235` — and holds at `±9999`, so the text
  keeps one width;
- `split_ms` renders a sector as `S.mmm`, as `M:SS.s` from a minute and as
  `M:SS` from ten, so an out-lap sector keeps the six characters a box is sized
  for;
- `hours_minutes_ms` renders `HH:MM` in whole hours, `minutes_ms` the whole
  minutes as `MM` and `seconds_ms` the seconds of the minute as `SS`: the parts
  of one clock, so its seconds can sit beside it smaller and dimmer.

The `number` transform renders `value * scale + offset` with `decimals` digits
after the point:

```json
{
  "binding": "engine.water_temperature",
  "transform": {
    "type": "number",
    "decimals": 0,
    "scale": 1.8,
    "offset": 32,
    "suffix": "°F"
  }
}
```

`decimals` defaults to `0` and is limited to 4, `scale` defaults to `1` and
`offset` to `0`, so `{"type": "number", "decimals": 2}` only adds precision.
`absolute: true` drops the sign, so places gained and lost read as one number
beside an arrow that tells them apart.
Unit conversion is expressed through `scale` and `offset` because the device
holds no unit names; the configurator's Units choice writes them for the common
conversions, tyre pressure starting in psi, and writes nothing else. Its "as in
SimHub" choice writes `unit` instead, a units field such as `units.temperature`:
the conversion that field's value picks replaces `scale` and `offset`, so the
number follows the unit SimHub shows while every rule stays in the catalog's
unit. A unit whose numbers come out more than about three times smaller than the
catalog's shows at least one decimal, more than about thirty times smaller at least
two: bar keeps two, psi and gallons one. `significant` keeps at most that many digits by dropping decimals as the
value grows: `decimals: 2` with `significant: 3` gives 5.23, 23.5 and 235. The
transform accepts every numeric binding and also a text binding whose source
parses as a plain number. A source that does not parse renders the placeholder,
exactly like an unavailable value.

A coded field shows as words where the document's `labels` name them — a set
per field, `{"field": "transmission.gear_number", "labels": [{"code": -1,
"text": "R"}, {"code": 0, "text": "N"}]}` — in every text and LED text that
shows it, prefix and suffix kept; a code without a word shows as its number.
`smooth: false` on one text source keeps it on the value as received while the
dashboard smooths numbers.

Without `transform`, source text is preserved; a numeric value that arrived
with no text of its own — nothing the SimHub line protocol produces — is shown
as an integer, or as a float to three decimals with trailing zeros dropped.
Optional `prefix` and `suffix` strings belong to the transform rather than to
one of its types, so they apply to an untransformed value too; each is limited to 15 UTF-8 bytes, and a value
long enough to crowd them out keeps its own text. Incompatible binding,
modifier, and transform types are rejected before the dashboard is created. A
key of the other transform type — `format` on a `number`; `decimals`, `scale`,
`offset`, `absolute` or `significant` on a `time` — is accepted and ignored.

## Widgets that map one source

`text` composes its sources into a string; the other telemetry-driven widgets
consume one source and map it through an input window instead. That window is
`minimum` and `maximum` on the widget itself, in the binding's own units, and
the resulting fraction is clamped, so a value outside the window reads as full
or empty rather than overflowing. The source is read as a number the same way a
condition source is: booleans as 0 and 1, and a text-formatted field parsed the
way the `number` transform parses one. The properties, defaults and ranges of
every widget type are in the generated
[configuration-schema.md](configuration-schema.md); what follows are the rules
the table cannot state.

```json
{
  "type": "bar",
  "id": "rpm_bar",
  "source": { "binding": "engine.rpm" },
  "minimum": 0,
  "maximum": 8000,
  "orientation": "horizontal",
  "fill_color": "#00C853"
}
```

- `bar` fills from `origin` — the value inside the window the fill grows out
  of, which is what makes a centred delta bar. The frame background is the
  track, so a bar needs no track colour of its own.
- `arc` spreads `sector_deg` either side of `center_angle_deg`, so the sector
  is authored by its middle and its width rather than by a start and an extent.
  `mark` changes the drawing, not the mapping: `ring` fills the sector up to
  the value, `needle` points a line from the centre at it, as thick as the ring
  and reaching the same radius, so a needle needs no geometry of its own.
- Both ring shapes — the `arc` widget and an `indicator` in `arc` shape — take
  the circle they draw on from `radius_px` and `x_offset_px` / `y_offset_px`,
  which move the circle without changing its radius. `centering` decides what
  the box holds in the middle: `circle`, the centre of the ring's own circle,
  or `figure`, the bounding box of the band actually drawn — thickness and the
  sector's ends included — so a radius larger than the box keeps the band in
  the middle of the box and drives the circle's centre out of it. A needle
  still pivots on that centre wherever it lands.
  A zero radius keeps the rule the box always had: half the shorter inner side
  less half the thickness. A radius of its own may be larger than the box and
  the centre may sit outside it; the widget still clips to its box, so what
  reaches the screen is the band of that circle crossing the box — how a
  shallow rev band across the top of a round display is authored without a box
  the size of the circle. A ring on the box must fit twice across the shorter
  side; a ring with its own radius only has to be no thicker than twice it.
- `indicator` lights up to 16 `segments`, each with its own `threshold` on the
  mapped fraction; `blink_threshold` defaults to `2`, outside the clamped
  fraction, so a strip never blinks unless asked. Once the fraction reaches
  `blink_threshold`, every lit lamp blinks with a period of **twice** its
  `blink_ms` — the lamps toggle every `blink_ms` — and the phase comes from the
  device clock rather than from the moment the threshold was crossed, so two
  strips with the same `blink_ms` blink together. This is not the same
  `blink_ms` a styling rule carries, which is a full period; the two properties
  share a name and mean different things. An `arc` shape spends
  `segment_gap_px` along its own ring and rounds lamp ends rather than corners;
  whole degrees are all an arc resolves, so lamps and gaps are snapped to one
  size each and the group is centred on `center_angle_deg` rather than filling
  the sector —
  no lamp is wider than its neighbour. `inverted` lights from the far end
  without changing which lamp lights when, so a mirrored pair of rev bars is
  one authored strip placed twice.
- `graph` samples on a clock of its own, not when the screen repaints and not
  when telemetry arrives: sampling on the repaint silently halved a 16 ms
  interval on a dashboard drawing at 32 fps, and sampling on arrival handed the
  plot the feed's jitter. Each trace reads its source through the value
  follower whatever `dashboard.smoothing` says, interpolating when it is `off`,
  so a sample taken between two packets lies between them instead of repeating
  the last one. A trace passes through each sample at its exact height, with
  round joins, so it neither steps on a gentle slope nor notches at a bend.
  `sweep` draws the traces across the plot over their oldest samples instead of
  scrolling the plot under them, with a gap ahead of the newest of three line
  widths, or a quarter of the plot if that is less, widened to whole samples: a
  sample then redraws the columns it changes, not the whole plot. `traces` adds
  up to two more sources over the same plot, sharing the point count and the
  clock with windows of their own. Two allowances are kept clear inside the
  plot: half the line width, so a value at either end of its window is drawn
  whole, and, when `border.radius_px` rounds the frame, enough for the plot's
  corners to clear the curve. A styling rule that names a `color` repaints
  every trace at once. The history is presentation state; nothing else can read
  it.
- `shape` and `image` bind no telemetry of their own, except that an image
  whose asset is a **sprite sheet** draws one frame: `sprite_frame` picks it
  outright, or `sprite_frame_source` picks it from telemetry, rounded and
  clamped to the frames the sheet holds; while that value is unavailable the
  board draws `sprite_frame`. `sprite_loop` plays the frames in turn
  instead, one every `speed_ms`, and is ignored with a source or a single
  frame. Each change redraws the whole picture, so a playing picture is kept
  small. `sprite_frame` is the only widget property whose valid range comes from
  an uploaded asset rather than from the contract, and a frame past the sheet is
  a composition error, except while `sprite_loop` plays it. An `alpha8` asset
  carries coverage and no colour, so there `recolor` *is* the colour: omitted it
  draws white, and `recolor_opa` does not apply. The alpha of `recolor`, or of a
  rule's `color`, fades the whole picture; only `recolor_opa` weakens the tint.
- `track_map` binds nothing: the SimHub plugin sends the outline and every
  car's place on the lap ([ADR 0043](adr/0043-track-map.md)). The track is
  fitted inside the inner box less a margin of half the widest of the line,
  a car and the player's dot with its ring, plus a pixel. `fit_rotation` tries
  every 5° from 0 to 175 and keeps the angle that draws the track and its pit
  lane largest, the smallest angle on a tie; `rotation_deg` turns it further, clockwise, and the
  result is fitted again and centred. Until an outline arrives the cars run
  clockwise round a ring with the line at the top. The pit lane is half the
  line's width, at least a pixel; the finish mark crosses the track
  `2 × line_width_px + 8` pixels long and half the line's width thick, at
  least two, and a sector mark as long, a quarter of the line's width thick,
  at least a pixel. Every dot sits in a one-pixel ring of the background
  colour, the player's in `player_border_color` when it is set. A car's colour
  is its role's when that colour is set, else its class's, else `car_color`,
  and a car in the pit lane takes `pit_car_color` or half strength; it is drawn on the pit lane only while `pit_lane_color` draws
  one. Between two updates every car glides along the lap to its newest place,
  about two updates behind so that a late update does not stop it, whatever
  `dashboard.smoothing` says; a car that jumps more than a thirty-second of a
  lap, changes between the track and the pit lane or returns after a 250 ms pause
  is placed at once. Dots sit to a quarter of a pixel. The cars are redrawn at
  most once per `refresh_ms`, 25 ms by default. A styling rule's `color` repaints
  the whole track. The map, like a graph's plot, is painted opaque in the
  widget's background, as its rules and ramp leave it and laid over the colour
  behind it, inside the corner reserve a rounded frame needs, so a gradient
  shows only around it; a map area under 16 pixels draws nothing.
  `view: follow` keeps the player's dot in the middle and draws the track
  `follow_zoom_percent` closer than the whole-track fit, the line and the dots
  at their own size; a `source` speed pulls it out by up to `zoom_out_percent`
  of that zoom between `zoom_out_from` and `zoom_out_to`. The follow view
  redraws the whole map once per `refresh_ms`: on the JC1060P470C a 460 px map
  cost 12 to 13 ms a frame at 25 ms and about 6 ms at 50 ms, so a follow map
  wants 50. `position_color` writes each car's overall position in its dot in
  `position_font`, only while the plugin reports `track.map.cars_by_position`: no numbers
  while a car is left out ahead of another, such as one in its garage.

- `table` draws up to twelve rows, each a packed text field whose cells are
  separated by `|` ([ADR 0050](adr/0050-table-widget.md)), in up to eight
  columns; a column shows one cell, counted from 1, at its own x, width,
  alignment, font and colour, and `class_fill` paints it in the class colour the
  `class_cell` index picks. `player_cell` names the cell that holds 1 on the
  player's row, which takes `player_row_color` and `player_text_color`. A column's
  `state_cell` holds 0, 1 or 2 and picks its text colour from `state_0_color` to
  `state_2_color`, ahead of the player's; the plugin's last and best lap states
  are cells 9 and 10. A row
  whose field is empty draws nothing, and only a row whose field changed is
  redrawn. The SimHub plugin sends `session.standings.table_1` … `_11`.

## Uploaded images

An `image` widget draws an uploaded asset by identifier. The device holds no
decoder: the configurator converts the source PNG, JPEG or BMP into the pixel
layout the display draws, at the size chosen on the Images page, and keeps it
in its image library; `Save to board` installs the images the dashboard draws.
Resizing the widget leaves the bitmap as it was — artwork changes size only by
being converted again — and images are neither scaled nor rotated at runtime,
which is also what keeps the ESP32-P4 on its accelerated draw path.

Image identifiers follow the font-family rule: 1 to 31 lowercase ASCII letters,
digits, `_`, or `-`. Resolution is exact — a configuration naming an image the
device does not hold is rejected before it replaces the running dashboard,
exactly like a missing font family. The package format and its upload protocol
are defined in [Image asset storage](image-assets.md); installing a package
requires a reboot before its images can be drawn.

The Images page shows the images on this PC and those on the board as pictures
rather than as names. A library image is drawn from the converted bytes, banding
and all, and marked when the open dashboard draws it and when the board holds it
or holds a different copy; one staged from a file is drawn from that file,
because what it will become depends on the size and format still being chosen.
All of them sit on a checkerboard, so transparency reads as transparency rather
than as black, and one bar shows what the board's package occupies of its seven
megabytes.

## Widget captions

A `title` labels a widget's frame. Only `text` is required to place one; the
caption then sits half above the top of the widget's box, horizontally centred
on it, and the frame line behind it is cut so the label reads as a break in the
border rather than as text laid over it:

```json
"title": { "text": "WATER", "alignment": "top_left", "offset_x_px": 12 }
```

`alignment` picks which point of the widget's **outer** box the caption is
anchored to, on both axes, and `offset_x_px` and `offset_y_px` move it from
there. An anchor plus two offsets reaches any point, so a caption may sit on any
border, in a corner, or inside the widget; nothing constrains it to the box.

The anchor is one of nine names arranged as a grid, and the unprefixed row is
the vertically centred one:

| | left | centre | right |
| --- | --- | --- | --- |
| **top** | `top_left` | `top_center` | `top_right` |
| **middle** | `left` | `center` | `right` |
| **bottom** | `bottom_left` | `bottom_center` | `bottom_right` |

A caption defaults to `top_center`, which is where captions have always sat. The
top and bottom rows straddle their border line — half the caption above it, half
below — which is what lets the caption break it. The middle row sits inside the
box like any other content and crosses no border.

The cut follows wherever it lands. `border_gap` turns it off, and
`gap_padding_px` is the clear space kept around the caption inside it, 4 pixels
on each side by default. The cut is a thin band along one border line, clipped
to the widget's box, over whatever paints behind the caption — the widget's own
background when it has one that reaches the frame, otherwise the screen or the
container
behind it. Three consequences are worth knowing when authoring: a caption
crossing no border cuts nothing, a caption on a corner cuts the horizontal
border and not the vertical one, and because the band is straight, a caption
pushed into a rounded corner takes a bite out of the curve — offset it by about
`radius_px` plus the border width to clear it.

Where the caption is placed is authored, but the room a widget reserves for it
is not: a widget sized by its contents always reserves the default placement,
so moving a caption or turning its cut off never resizes the widget.

A caption needs a font as soon as it has text, and family resolution is exact —
see [Fonts](device-configuration.md#fonts).

A caption may also read telemetry rather than repeat what was authored, which is
what lets a panel name the track, the session or the compound it is showing:

```json
"title": { "text": "TRACK", "source": { "binding": "track.name" } }
```

`text` is then the fallback: the caption reads it until the field arrives, and
again whenever the field goes away or reports an empty string, so a source
without one is rejected. The widget's
box is measured against the fallback either way — a live string longer than it
is drawn past the box rather than resizing the widget, which keeps a caption
from moving the layout every time the value changes. The value is rendered as
the field reports it, so this is a text field's property above all; a numeric
one reads as its plain number.

The same nine anchor names position a text widget's `value` label, there against
the widget's **content area** — the box less its border and padding — rather
than its outer box, and without straddling anything. That property defaults to
`center`, and the three unprefixed names are what it accepted before the other
six existed, so a value authored as `left`, `center` or `right` still sits
vertically centred.

## Conditional styling

Every widget with a frame — which is every widget type — may watch one telemetry
field and restyle itself from it. The watched field is independent of what the
widget displays, which is what makes a shift indicator possible:

```json
{
  "type": "text",
  "sources": [{ "binding": "transmission.gear_number" }],
  "condition_source": { "binding": "engine.rpm_percent" },
  "conditions": [
    {
      "op": "at_or_above",
      "value": 0.97,
      "color": "#FFFFFF",
      "background_color": "#D50000",
      "blink_ms": 150
    },
    { "op": "at_or_above", "value": 0.9, "color": "#FF4040" }
  ]
}
```

The first rule whose comparison holds describes the widget, and whatever it
leaves unset stays as authored — rules do not accumulate, so order is the
priority. `op` is `above`, `at_or_above`, `below`, `at_or_below`, `equal` or
`not_equal`, compared against `value`; `bit_set`, which holds while bit
number `value` of the field is 1, counted from 1 (see the PC buttons above); or
`unavailable`, which holds while the
watched field has no value and ignores `value` — the one rule that applies
without one, so an icon or a word can hide while a game does not send its field. A rule may set `color`,
`background_color`, `border_color`, `title_color`, `hidden`, and `blink_ms`; up
to four rules per widget. `title_color` repaints the caption, so a `LAST` label
can turn with the lap time it names.

`color` is the widget's content colour, and what content means is the type's own
business: text paints its label, a bar and an arc their fill, a graph its line,
and an image its recolor tint. A shape and an indicator draw no content of their
own, so they take `background_color` and `border_color` and ignore `color`.

A colour left out of a rule keeps the widget's static colour, which also means a
rule cannot clear a background it did not paint. A widget that needs to switch
its background on and off should be authored without one and let a rule paint
it.

`blink_ms` is a full period between 100 and 5000 milliseconds, or 0 for steady:
the widget is visible for the first half of it and hidden for the second. The
whole widget flashes — background, frame, caption and value together — so a
warning reads as one pulsing box rather than as parts changing at different
moments. The phase restarts whenever the applied `blink_ms` changes, so a widget
is always visible on the frame that first applies a rule. An `indicator`
widget's own `blink_ms` is a *half* period measured on the device clock; the
name is shared, the meaning is not.

A rule applies while it matches, so a widget flashes for exactly as long as
traction control is engaged. `hold_ms` keeps it applied for that long after it
stops matching, up to 10000, which is what makes a trigger shorter than a blink
period visible at all:

```json
{ "op": "equal", "value": 1, "color": "#FFD400", "blink_ms": 200, "hold_ms": 1500 }
```

Re-triggering restarts the hold, so a rule that keeps matching never lapses.

The watched value is read as a number from any source type, with booleans as 0
and 1 and a text-formatted source parsed the way the `number` transform parses
one. A boolean field therefore takes `equal` or `not_equal` against `1` or `0`,
which is what the configurator offers once the watched field is a boolean.
While that value is unavailable, or while it does not hold a number, no rule
matches and the widget renders exactly as authored.

`background_inset_px` on the widget puts a gap between the border and whatever
paints the background, so a widget that turns red keeps its frame visible
instead of flooding to the edge. It applies to the authored background and to
one a rule paints, and the inset area shows whatever is behind the widget.

`fill_corners` decides how those fills meet a rounded corner. `rounded`, the
default, gives the background and a bar's value fill the box radius less
whatever they sit inside, which is what a filled widget has always drawn — and
what makes a half-filled bar round off its leading edge in the middle of the
track. `square` leaves them square and clips what sits inside the widget to its
outline instead, so the fill runs straight where it stops and still follows the
rounding where it meets the ends of the box. Text and an indicator's lamps are
clipped only with a `background_inset_px`; without one they can reach over the
rounded corners. Only the corners are clipped, and only while the radius is
non-zero, so a square box pays nothing for the property. With
`square` a container also clips the widgets inside it to that outline, whatever
`clip_children` says, and draws its border over them.

## Colour ramps and gradients

A `color_ramp` interpolates a colour from the same watched source rather than
switching it at a threshold. Its `target` selects what the colour paints —
`content`, `background`, or `border` — and up to four `stops` anchor it:

```json
{
  "condition_source": { "binding": "tyre.front_left.temperature" },
  "color_ramp": {
    "target": "background",
    "stops": [
      { "at": 60, "color": "#0091EA" },
      { "at": 85, "color": "#00C853" },
      { "at": 105, "color": "#D50000" }
    ]
  }
}
```

Below the first stop and above the last one the ramp holds that stop's colour,
so a value outside the authored band reads as its nearest edge. The ramp is the
base layer: a matching rule paints over it, and with fewer than two stops or an
unavailable value the authored colour stands.

Gradients are static rather than value-driven. `background_grad_color` with
`background_grad_dir` gives the frame background a linear gradient along the
`horizontal` or `vertical` axis. `fill_grad_color` on a bar or an arc lays a
gradient over the whole track, `fill_color` at the minimum end,
`fill_grad_mid_color` halfway when it is set, and `fill_grad_color` at the
maximum, and the fill uncovers it as it grows rather than stretching it between
its own ends, so a half-full bar shows the first half of the ramp and `inverted`
carries the ramp with the minimum. A background
gradient needs a background to run over, so it is drawn only while the
background has a colour, authored or from a rule, and a rule or a ramp that repaints the background or a bar's
fill replaces the near colour while the authored gradient stays. An arc's
gradient is a bitmap the size of its ring, larger by half when one of its
colours is see-through, prepared in external RAM when the dashboard is applied:
a rule or a ramp that recolours the fill paints it flat until the authored
colour returns, a needle ignores it, and a ring with a radius of its own must
not be wider than the display.
