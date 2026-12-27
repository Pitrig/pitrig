# Configuration schema reference

This file is generated from `configuration/configuration_schema.json`. It is the mechanical property reference for configuration schema 29. Narrative rules and presence semantics live in [device-configuration.md](device-configuration.md); the control protocol in [control-protocol.md](control-protocol.md).

Schema version: 29.

## Documents

The configuration is transferred and stored as three independent documents. Each carries the `board` identifier — so each is validated against the board it arrives at — plus the root sections listed here, and is rejected if it carries any other. `@PR:GET`, `@PR:SET`, `@PR:VALIDATE` and `@PR:APPLY` name one of them.

| Document | Carries | Maximum payload | Restart to take effect | Purpose |
| --- | --- | --- | --- | --- |
| `dashboard` | `board`, `dashboard` | 196608 bytes | no | The screens and every widget on them. The one document large enough to need the full payload bound, and the only one a live apply rebuilds in place. |
| `modules` | `board`, `hardware`, `more_hardware`, `led_groups`, `led_profiles`, `inputs`, `own_fields`, `module_fields`, `module_label_sets` | 65536 bytes | no | Peripherals beyond the display: the addressable LED outputs, and which PC inputs press the logical buttons the dashboard's controls act on. Separate from the dashboard so that adding one costs neither its bytes nor its restarts, and sized to carry a matrix's artwork inline rather than as an uploaded asset. |
| `protocol` | `board`, `telemetry_transport` | 1024 bytes | yes | Which link carries telemetry and how it is configured. The transport is bound once at startup, so writing this document stores a setting that is not yet in force — which is why it is the one document whose save asks for a restart. |

## Limits

| Constant | Value | Meaning |
| --- | --- | --- |
| `kMaximumPayloadSize` | 196608 | Largest compact JSON payload in bytes any one document may carry, for both the wire and NVS. It is the dashboard's bound — the widest of the three — so it is what sizes the shared line, record and reply buffers; each document is held to its own `max_payload` below. At the ~350 bytes of compact JSON a widget measures it carries around 560 widgets, which is what a document can actually instantiate — fewer than the per-type pools below add up to, and already past what one screen can address. Two of these, while a record is being replaced, and the other two documents take 118 of the 127 usable 4 KB pages of the 512 KB configuration partition; 224 KB would take 134, which is why it stops here. The buffers it sizes and the parser's document both live in external memory. |
| `kMaximumScreens` | 4 | Dashboard screens the driver swipes between. Widget storage is a dashboard-wide pool, so a screen costs only its reference table; what bounds the count is how many screens are reachable mid-corner rather than RAM. |
| `kMaximumWidgetsPerScreen` | 255 | Ordered widget references per screen, and the largest a uint8 count can address — which is what sets it. It is no longer the sum of the per-type caps below: the pool is dashboard-wide and deliberately larger than one screen, so four screens share it instead of each being able to hold all of it. What bounds the widgets across every screen is the pool itself, and what bounds a document is kMaximumPayloadSize, which at the ~350 bytes of compact JSON a widget measures carries fewer widgets than the pools could hold. |
| `kMaximumSharedLayers` | 4 | Shared layers one dashboard may hold (ADR 0048, shared layers). Each is one widget tree drawn above every screen it names, so a widget shown on several screens costs its pools and its payload once. |
| `kMaximumWidgetsPerLayer` | 64 | Ordered widget references at the top level of one shared layer. A layer holds the parts several screens repeat — a column, a row, a few slots — rather than a whole screen, and every top-level reference costs static memory in each configuration copy. |
| `kMaximumWidgetsPerContainer` | 32 | Ordered widget references inside one container: a shape, or one page of a slot. A container is an area of a screen rather than a screen, so it needs far fewer than a screen does. |
| `kMaximumNestingDepth` | 4 | How deeply containers may nest, counting a widget on a screen as depth 0. The parser recurses once per level, so this is what bounds the configuration task's stack rather than an authoring preference — and why a slot page costs nothing here: it is walked without a recursion of its own, so a slot spends exactly what a container shape spends. |
| `kMaximumActions` | 32 | Tap targets for the whole dashboard. An action makes one object clickable and costs one binding; the bound keeps that a decision about memory rather than an open list. |
| `kMaximumSlotPages` | 8 | Pages one slot switches between. A page costs one bare LVGL object and one row in the slot controller, so this bounds both; the flat page table the parser addresses is kMaximumSlotWidgets * kMaximumSlotPages entries. |
| `kMaximumTextWidgets` | 240 | Text widget storage for the whole dashboard, and the largest pool because a dense dashboard spends most of its widgets here: a tyre quadrant alone is eight readouts. Widget storage costs external RAM only, so what bounds this is the frame rather than memory - see ADR 0026. |
| `kMaximumShapeWidgets` | 240 | Shape widget storage for the whole dashboard. Shapes carry a dashboard's layout and hold other widgets, so this is the most generous cap after text: every container spends one, and a dense screen spends them faster than it spends any gauge. |
| `kMaximumSlotWidgets` | 24 | Slot widget storage for the whole dashboard. A slot is an area that switches what it shows, and every page it holds is a live object built at composition, so it is capped far below the shape pool. |
| `kMaximumBarWidgets` | 48 | Bar widget storage for the whole dashboard. |
| `kMaximumArcWidgets` | 24 | Arc widget storage for the whole dashboard. |
| `kMaximumIndicatorWidgets` | 16 | Indicator strip storage for the whole dashboard. |
| `kMaximumGraphWidgets` | 6 | Graph storage for the whole dashboard. Each instance owns a sample ring buffer, which is why this cap is the smallest. |
| `kMaximumImageWidgets` | 64 | Image widget storage for the whole dashboard. Generous because an image that never changes is among the cheapest widgets to draw, and a dashboard that leans on artwork rather than on shapes spends its budget here instead. |
| `kMaximumTrackMapWidgets` | 4 | Track map storage for the whole dashboard. Each instance keeps a picture of the outline as large as its box in external RAM, and one map a screen is as many as a dashboard needs. |
| `kMaximumTableWidgets` | 2 | Table storage for the whole dashboard. A table is one widget however many cells it draws; it keeps a copy of each row, which is why the cap is small. |
| `kMaximumTableRows` | 12 | Rows in one table, each bound to one packed text field (ADR 0050). |
| `kMaximumTableColumns` | 8 | Columns in one table. |
| `kMaximumIndicatorSegments` | 16 | Segments in one indicator strip. |
| `kMinimumBlinkMs` | 100 | Fastest blink period any rule may ask for. Below this a widget reads as a strobe rather than an indicator, and the eye stops resolving the state it is meant to signal. |
| `kMaximumBlinkMs` | 5000 | Slowest blink period any rule may ask for. Past this the widget spends so long in one phase that it reads as one that failed to update. |
| `kMaximumHoldMs` | 10000 | Longest a styling rule, or a slot page raised by an event, may outlive the match that raised it. Past this it stops reading as a reaction to the car and starts reading as a stuck dashboard. |
| `kMaximumGraphPoints` | 128 | Samples one graph retains. The ring buffer is sized by this whatever point_count asks for. |
| `kMaximumGraphSources` | 3 | Telemetry sources one graph draws on a single plot, counting the widget's own. Each one costs a point array and an LVGL line of its own, which is why this is the smallest of the multi-source caps. |
| `kMaximumGraphTraces` | 2 | Entries in a graph's traces array: kMaximumGraphSources less the one the widget's own source already is. An array capacity has to name a limit of its own, which is why the total is stated separately. |
| `kMaximumTextSources` | 3 | Telemetry sources one text widget composes into a single string. Raising this grows the per-widget document storage, the widget render state, and the binder arrays. |
| `kMaximumValueModifiers` | 4 | Value modifiers per text widget source. |
| `kMaximumColorStops` | 4 | Stops in one widget colour ramp. Four is a normal, caution, warning and limit band, the same bands the conditional rules cover discretely. |
| `kMaximumWidgetConditions` | 4 | Conditional styling rules per widget. Four covers a normal, caution, warning and limit band. |
| `kMaximumSpriteFrames` | 64 | Frames one uploaded image may hold as a sprite sheet. A frame costs only its own pixels — every frame of a sheet is an offset into the one buffer the image was already loaded into — so this bounds what an author can address rather than what the device spends. Must match kMaximumSpriteFrames in the image contract. |
| `kImageIdCapacity` | 32 | Uploaded image identifier storage including the terminator (31 usable bytes). Must match kImageIdCapacity in the image contract. |
| `kWidgetIdCapacity` | 16 | Widget identifier storage including the terminator (15 usable bytes). |
| `kWidgetTitleCapacity` | 16 | Widget title text storage including the terminator (15 usable bytes). |
| `kUnavailableTextCapacity` | 16 | Placeholder text storage including the terminator (15 usable bytes). |
| `kValidationPathCapacity` | 48 | Storage for the dotted property path reported with a rejection, including the terminator. |
| `kValueBindingCapacity` | 4 | A binding as the board stores it: the field's wire id, one or two characters, with the terminator. Files and the configurator hold the canonical name there instead, up to host_value including the terminator, the limit the telemetry catalog generator checks names against (ADR 0051). |
| `kMaximumDashboardFields` | 255 | Entries of the dashboard's field table: every field its widgets, rules and controls read, and the source of each derived one (ADR 0051). |
| `kMaximumModuleFields` | 64 | Entries of the modules document's field table, for the LED effects' sources and conditions (ADR 0051). |
| `kMaximumBoundFields` | 320 | Fields one board keeps a state slot for: the union of both documents' tables and the fields the firmware reads itself (ADR 0051). |
| `kMaximumLabelSets` | 16 | Label sets the dashboard holds: one per coded field its texts show as words, such as a gear or a forecast (ADR 0051). |
| `kMaximumModuleLabelSets` | 8 | Label sets the modules document holds, for the LED text effects (ADR 0051). |
| `kMaximumFieldLabels` | 12 | Codes one label set names; a code it leaves out shows as its number. |
| `kFieldLabelCapacity` | 16 | Label storage including the terminator (15 usable bytes). |
| `kMaximumUnitSets` | 8 | Unit sets the dashboard holds: one per units field whose value picks how a number is converted (ADR 0051). |
| `kMaximumUnitChoices` | 4 | Conversions one unit set offers, one per value of its units field. |
| `kValueAffixCapacity` | 16 | Transform prefix and suffix storage including the terminator (15 usable bytes). |
| `kMaximumHardwareDevices` | 4 | Peripherals one board may declare. It is the number of LED outputs a board can drive: each one owns an RMT transmit channel, and four is what both the ESP32-S3 and the ESP32-P4 have. |
| `kMaximumLedEffects` | 48 | Layers one output composes its picture from. Effects overwrite rather than resolve, so the count is how many things may be true at once about one chain, not how many rules describe one lamp. |
| `kFirstLedEffects` | 32 | Layers of one output a configurator up to 0.6.5 reads. It takes a longer list for damaged and a key it does not know for the work of a newer Pitrig, so a board's document and a saved file with more of them carry the outputs in more_hardware. |
| `kMaximumLedsPerOutput` | 512 | Lamps on one data line. What sets it is time rather than memory: 512 lamps take 12 ms to clock out at 800 kHz, which is already most of a frame at 60 Hz, and an RGBW chain takes a third longer again. |
| `kMaximumLedsTotal` | 1024 | Lamps across every output. Outputs transmit on their own channels at the same time, so what this bounds is the frame buffer and the current the board can plausibly be asked to switch, not the frame time. |
| `kMaximumLedSegments` | 8 | Straight runs one strip's physical arrangement may describe. A wheel rim is three runs and a halo around a screen is four, so eight covers every mounting anyone has asked for while keeping the description readable. |
| `kMaximumLedParts` | 16 | Runs of lamps one strip layer may cover. Two cover the flags at both ends of a wheel, four its corners, and sixteen leave room for a layer whose lamps light in an order of their own, one part a lamp. |
| `kMaximumMatrixSide` | 16 | Columns or rows one matrix panel may have, and the same ceiling on a matrix picture's geometry; a strip's picture is one row as long as the strip. Sixteen is where the panels stop rather than where the lamp budget does - a square panel at this bound is 256 lamps, half of what one output may drive - and eight by eight, the default above, is what nearly everyone mounts. It is also what keeps a layer's panel mask to sixty-four digits. |
| `kMaximumLedSprites` | 20 | Pictures one output may carry. They travel inside the document, so this and the pixel capacity below are what keep a matrix's artwork inside the payload bound. |
| `kFirstLedSprites` | 8 | Pictures of one output a configurator up to 0.6.5 reads, for the reason kFirstLedEffects gives. |
| `kFirstModulesPayload` | 32768 | Bytes of hardware, inputs, labels and the field table that a configurator and a board up to 0.6.5 take in one modules document. A longer one carries the outputs in more_hardware, for the reason kFirstLedEffects gives. |
| `kMaximumLedSpriteFrames` | 16 | Frames one sprite may hold. Frames share a geometry and a palette and are stored back to back, so a frame is an offset rather than an entry. |
| `kLedPaletteSize` | 16 | Colours one sprite names. Sixteen is what one hexadecimal digit addresses, which is why a pixel costs half a byte. |
| `kLedSpritePixelCapacity` | 1025 | Pixel digit storage for one sprite including the terminator (1024 usable). Sixteen frames of eight by eight, or four of sixteen by sixteen, and the same budget however it is spent. |
| `kLedPanelMaskCapacity` | 65 | Panel mask storage including the terminator (64 usable digits). Four pixels to a digit covers the whole 16 by 16 panel a matrix may have, and an eight by eight one spends sixteen characters on saying where a layer shows. |
| `kMaximumLedColorRules` | 4 | Colour rules one layer may carry. Four is the normal, caution, warning and limit band kMaximumWidgetConditions covers for a widget, and a rule costs every layer of every device the room to hold one, which is why it is stated separately rather than shared. |
| `kLedTextCapacity` | 32 | Static text a text effect may carry including the terminator (31 usable bytes). |
| `kMaximumLedFadeMs` | 5000 | Slowest a layer may appear or go. Past this it reads as a lamp that failed to follow its gate. |
| `kMaximumLedGroups` | 16 | Groups of layers the modules document names, shared by every output. |
| `kLedGroupIdCapacity` | 32 | Layer group identifier storage including the terminator (31 usable bytes). |
| `kMaximumLedProfiles` | 8 | Profiles the modules document may name. A profile is a choice among the layer groups, so there are never more useful ones than groups. |
| `kLedProfileNameCapacity` | 32 | Profile name storage including the terminator (31 usable bytes). |
| `kMaximumLedProfileChoices` | 32 | Rows that give a game or one of its cars a profile. The board never reads them. |
| `kMaximumOwnFields` | 32 | Fields an author may make out of SimHub properties and formulas. The board never reads their definitions, only their values. |
| `kOwnFieldIdCapacity` | 3 | Own field identifier storage including the terminator: a letter for the type and one more character. |
| `kOwnFieldNameCapacity` | 48 | Own field name storage including the terminator (47 usable bytes). |
| `kOwnFieldExpressionCapacity` | 1024 | Storage of an own field's property name or formula including the terminator (1023 usable bytes). |
| `kGameIdCapacity` | 48 | Bytes for a game as SimHub names it, terminator included. |
| `kCarIdCapacity` | 96 | Bytes for a car as SimHub names it in one game, terminator included. A car somebody added to a game carries the name of its folder, which is what sizes this. |
| `kMaximumInputButtons` | 16 | Logical buttons PC inputs and board keys can drive. PC inputs reach the board as the bits of input.buttons, so this is also how many of that field's bits mean anything. |
| `kMaximumInputSources` | 4 | Inputs one logical button answers to, PC inputs and board keys together, so a wheel button and a key on the board can press the same one. |
| `kMaximumBoardKeys` | 32 | Keys a board may carry itself, such as the two beside the T-Display-S3's USB connector. Key N is also button N of the board's USB gamepad, whose 32 buttons set this bound. |
| `kMaximumSwitchPositions` | 12 | Positions of the one multi-position switch, the most a rotary switch on a rim offers. Position N reaches the board as the value N of input.switch. |
| `kInputNameCapacity` | 24 | Bytes for a logical button's name, terminator included. |
| `kInputSourceCapacity` | 96 | Bytes for one PC input as SimHub names it, terminator included. A joystick button carries the device's whole product name, which is what sizes this. |
| `kMaximumControlBindings` | 32 | Actions the buttons of one dashboard perform: one for every logical button, with room for as many again for a button that does two things. |
| `kMoreControlBindings` | 32 | Actions a board's document and a saved file carry in more_bindings: the ones a configurator up to 0.6.5 does not know, which it would take for damage among bindings. The board counts both lists against kMaximumControlBindings. |
| `kMaximumControlRules` | 4 | Rules that bring a screen forward on a game event, one per screen a dashboard can have. |
| `kMaximumIdleReturnMs` | 600000 | Longest wait without a press before a dashboard or a slot goes back home: ten minutes. |
| `kMaximumDismissMs` | 600000 | Longest a dismissed slot page stays away when its dismissal is timed: ten minutes. |
| `kTelemetryIdleMs` | 2000 | Silence after which the telemetry_idle gate of a lamp effect and the telemetry_idle trigger of a screen rule start holding. Long enough that a pause between lines is not an outage, short enough that a closed SimHub or an unplugged PC is noticed before the lamps or the screen look stuck. |
| `kMaximumRealMagnitude` | 1000000000 | Largest magnitude a real number in a document may carry; a larger one is refused as out of range. |

## Enumerations

| Type | Accepted values | Meaning |
| --- | --- | --- |
| `TelemetryFieldType` | `float32`, `int32`, `uint32`, `boolean`, `text` | How the board parses and stores a field's value: the catalog's type for that wire id. |
| `DerivedFieldRule` | `none`, `bit`, `column` | none for a field the plugin sends; bit reads one bit of source as a boolean; column reads one |-separated column of a text source (ADR 0049). |
| `HardwareDeviceType` | `rgb_strip`, `rgb_matrix` | Peripheral kind discriminator for an entry of the hardware list. A strip and a matrix are separate devices on separate pins rather than segments of one chain: each owns its data line and, on the wire, its own transmit channel. Buttons and encoders become further values of this rather than further sections. |
| `LedChip` | `ws2812b`, `sk6812_rgbw` | Addressable LED family on an output. ws2812b also covers WS2812, WS2813 and WS2815, which differ in supply and redundancy rather than in the three bytes they read. sk6812_rgbw adds a fourth white byte, so the same chain costs a third more time on the wire. |
| `LedColorOrder` | `grb`, `rgb`, `brg`, `rbg`, `gbr`, `bgr` | Order in which a lamp reads its colour bytes. WS2812B and SK6812 read green first; some strips sold under those names, and most WS2811 ones, do not, and show red as green. The white byte of sk6812_rgbw stays last. |
| `MatrixOrder` | `progressive`, `serpentine` | How a matrix panel's rows are wired. progressive starts every row at the same side; serpentine reverses alternate rows, which is what most ready-made panels do. Ignored by a strip. |
| `MatrixOrigin` | `top_left`, `top_right`, `bottom_left`, `bottom_right` | Corner the first lamp of a matrix sits in. Ignored by a strip. |
| `LedSegmentDirection` | `right`, `left`, `up`, `down` | Way a run of a strip's arrangement extends across the mounting, read while drawing the strip rather than while driving it. Each run starts one step from where the previous one ended, in its own direction, which is how a chain bends around a corner. |
| `LedEffectType` | `solid`, `gradient`, `steps`, `gauge`, `animation`, `sprite`, `text` | What an effect paints over the lamps it covers. The order of these values indexes the generated painter table, so a new kind is appended rather than inserted. |
| `LedAnimationKind` | `rainbow`, `scan`, `pulse`, `wipe`, `chase`, `comet`, `theater`, `sparkle`, `strobe`, `bounce` | Motion an animation effect draws. Read only by that kind. comet trails span lamps of fading tail behind its head, theater lights every span-th lamp and steps them along, sparkle flashes span lamps at random spots each pass, strobe flashes the whole layer briefly once a pass, and bounce runs a block of span lamps to the end and back. A new kind is appended rather than inserted. |
| `LedPartLayout` | `joined`, `each` | How a strip layer spreads what it paints over its parts. joined lays them end to end in the order they are listed, so a fill runs from the first part into the next; each paints the whole effect in every part at once, so the flags at both ends of a wheel flash as one. |
| `LedGate` | `always`, `conditions`, `telemetry_idle` | When an effect paints at all. always paints on every frame; conditions paints while its rules hold; telemetry_idle paints only after kTelemetryIdleMs of silence, which is what a lost-link warning wants. SimHub keeps sending while it is open, so an animation for when no game runs wants conditions on session.game_running. |
| `LedEvent` | `none`, `changed`, `increased`, `decreased` | Moment a layer's rule waits for instead of comparing. none compares through op and value; changed, increased and decreased hold on the one frame the value moves that way, so the layer's hold_ms is how long it shows. The first value of a field is where it starts rather than a change, and so is the first after the field was absent. |
| `LedConditionMatch` | `any`, `all` | How the rules of a layer or of a group add up. any holds while one of them does; all needs every one at once. |
| `LedFont` | `regular_4x6`, `bold_4x6`, `regular_6x8`, `bold_6x8` | Built-in bitmap face a text effect draws with, named by the pixels one glyph occupies and its weight. Compiled into the firmware, so text on a matrix needs no uploaded font and works on a board with no display to install a font package for. Each face carries only the digits, N and R, which is what a gear readout spells and all a panel this small can spell legibly. |
| `OwnFieldSource` | `property`, `ncalc`, `javascript` | What an own field's expression is: the name of a SimHub property, or a formula in one of the two languages of SimHub's own engine. |
| `OwnFieldRate` | `fast`, `normal`, `slow` | How often the plugin reads an own field: 60, 20 or 5 times a second, as the catalog's fields of that rate. Only a changed value is sent. |
| `LedLettering` | `digits`, `capitals_3x5`, `capitals_5x7` | Alphabet a text effect draws with. digits leaves the face to font, which holds the digits, N and R; the other two carry the capitals, the digits and the common signs in one weight, and set font aside. Small letters draw as capitals and an accented Latin letter as its plain one; a sign outside the face leaves a gap. |
| `BoardId` | `t_display_s3`, `guition_esp32_4848s040`, `guition_jc1060p470c`, `esp32s3_devkit` | Immutable hardware identity. Must match the firmware build or the configuration is rejected. A board that declares no display carries no dashboard either: a dashboard section on one is rejected rather than quietly ignored, because an author who wrote it meant it to be drawn somewhere. |
| `TelemetryTransportId` | `board_default`, `native_usb_cdc`, `uart` | Telemetry transport selection. board_default defers to the immutable board descriptor. |
| `TextAlignment` | `top_left`, `top_center`, `top_right`, `left`, `center`, `right`, `bottom_left`, `bottom_center`, `bottom_right` | Which point of a box the text is anchored to, on both axes. The unprefixed names are the middle row, so left, center and right sit vertically centred. Used for a text widget's value inside its content area and for a frame caption on its outer box. |
| `ValueTransformType` | `none`, `time`, `number` | Presentation transform applied after the modifier pipeline. |
| `TimeFormat` | `duration_ms`, `signed_duration_ms`, `clock_ms`, `compact_duration_ms`, `compact_clock_ms`, `signed_digits_ms`, `split_ms`, `hours_minutes_ms`, `minutes_ms`, `seconds_ms`, `lap_ms` | The format a time transform names, in the order of transformers::time_transform::Format; TimeTransformConfig describes each. |
| `GradientDirection` | `horizontal`, `vertical` | Axis a linear gradient runs along. Only used when a gradient colour is set. |
| `ColorRampTarget` | `content`, `background`, `border` | Which part of a widget the colour ramp paints. What content means is the widget type's own business: text paints its label, a bar its fill. |
| `ConditionOperator` | `above`, `at_or_above`, `below`, `at_or_below`, `equal`, `not_equal`, `bit_set`, `unavailable` | Comparison a styling rule applies to the numeric value of its condition source. bit_set holds while bit number value of the source is 1, counted from 1 like the logical buttons of input.buttons, so a rule can follow one button; it never holds for a value below 1 or above 32. unavailable holds while the source has no value, its own value ignored, so a widget, a page, a screen or a lamp can follow a field the game does not send. |
| `WidgetActionType` | `none`, `next_screen`, `previous_screen`, `goto_screen` | What a tap on a widget does. none is the default and leaves the object refusing input, which is what every widget did before actions existed. |
| `ScreenTransition` | `slide`, `none` | How the dashboard swaps one screen for another. slide is LVGL's animated screen load, the horizontal move a swipe reads as. none replaces the screen in a single frame: the animation composites both screens for its whole duration, which on a screen filled with widgets costs more per frame than either screen alone, so a dashboard that cannot afford it says so here rather than living with the drop. |
| `ValueSmoothing` | `off`, `interpolate`, `predict` | Whether a mapped value moves between the packets that carry it. off draws each packet as it lands, so a feed slower than the panel steps. interpolate glides from the value shown to the packet just received so as to arrive exactly when the next packet is due: continuous motion with no overshoot, one telemetry period behind - 16 ms at 60 Hz, 50 ms at 20 Hz. predict keeps moving at the rate the last two packets showed and folds the error the next packet reveals into the period that follows: nothing behind on average, but a reversal overshoots by up to one packet's worth of motion. A pause longer than 250 ms between two packets of a field is a jump rather than a movement and is drawn at once, so a value that changes on events never glides. Bars, arcs, needles and number-transformed text follow it, and graph traces glide whatever it says, as interpolate does when it is off; conditions, ramps, captions and indicators read the packet itself. |
| `ValueModifierType` | `lap_timer` | Stateful value processing implemented by a module behind the pipeline callback. |
| `BarOrientation` | `horizontal`, `vertical` | Axis a bar fills along. A vertical bar grows upwards unless it is inverted. |
| `TrackMapView` | `whole`, `follow` | What a track map shows: the whole track fitted in its box, or a closer view that keeps the player in the middle and moves with them. |
| `ShapeKind` | `rectangle`, `ellipse` | Outline a shape widget takes. A line is a thin rectangle, so it needs no kind of its own. |
| `FillCorners` | `rounded`, `square` | How what the box paints inside itself meets a rounded corner. rounded gives the background and a value fill the box radius less whatever they are inset by, which is what a filled widget has always drawn. square leaves them with square corners and clips the box to its own outline instead, so a bar keeps a straight leading edge while its ends still follow the rounding. Nothing to decide while the radius is zero. |
| `ArcMark` | `ring`, `needle` | What an arc draws at the angle its value maps to. ring fills the sector up to it; needle points a line from the centre at it, over the same track. The mark changes, the mapping does not, so a needle needs no geometry of its own: it spans the radius the ring would occupy and takes its width from thickness_px. |
| `RingCentering` | `circle`, `figure` | What the box centres. circle puts the middle of the ring's circle in the middle of the box, which is what a gauge filling its box wants. figure centres what is actually drawn instead — the band between the sector's ends, thickness included — so a radius larger than the box keeps the band in the middle and drives the circle's centre out of the box rather than the band off it. The offsets move whichever of the two lands there. |
| `IndicatorShape` | `strip`, `arc` | How the lamps are laid out. strip runs them along the widget's orientation; arc spaces them around a sector, which is the rev ring a round dashboard is built on. A strip reads orientation, an arc reads the ring geometry, and each ignores the other's. |
| `ControlAction` | `next_screen`, `previous_screen`, `show_screen`, `hold_screen`, `home_screen`, `next_page`, `previous_page`, `show_page`, `hold_page`, `dismiss_page`, `display_brighter`, `display_dimmer`, `leds_brighter`, `leds_dimmer`, `leds_toggle`, `next_led_profile` | What a logical button does. The screen actions move the dashboard, hold_screen only while the button stays down, and home_screen returns to the controls' home screen. The page actions work on one named slot the same way, and dismiss_page sends away the page an event raised there. The display steps its backlight by a tenth between 10 and 100 % and remembers it across restarts; the brightness and toggle actions of the LEDs scale every output by a tenth or switch them all off and on again until the next restart, and next_led_profile goes to the next of the LED profiles, from the last to the first. |
| `SlotDismiss` | `next_event`, `timed`, `session` | How long a raised page stays away once a button dismisses it. next_event brings it back the next time its trigger fires anew: a value that changes again, or a comparison that stops holding and then holds again. timed keeps it away for dismiss_ms whatever happens. session keeps it away until the board restarts or the game starts a new session. |
| `SlotDurationFrom` | `rule_end`, `rule_start` | Where duration_ms of a conditions page starts to count. rule_end keeps the page up while a rule holds and for duration_ms after it stops. rule_start keeps it up for duration_ms from the moment a rule starts to hold, takes it down then even if the rule still holds, and raises it again only after the rules stop holding and then hold again, which is what a popup over a lap or a penalty wants. |
| `ControlTrigger` | `conditions`, `telemetry_idle` | What holds a screen rule. conditions holds while one of its comparisons over the source holds. telemetry_idle holds while no telemetry has arrived for kTelemetryIdleMs, or none since the board started, which is what an idle screen for a closed SimHub or an unplugged PC wants. SimHub keeps sending while it is open, so a screen for when no game runs wants conditions on session.game_running. |
| `SlotTrigger` | `none`, `value_changed`, `conditions` | How telemetry raises a slot page over the ones the tap cycles. none is a plain page reached only by tapping. value_changed raises it whenever the watched value differs from the last one seen, which is what makes a momentary aid such as ABS visible without naming a threshold. conditions raises it while one of its comparisons holds. |
| `WidgetParentKind` | `screen`, `shape`, `slot_page` | Which table parent_index addresses. Written by the parser, never authored: a widget names its parent by the index of the object that owns its coordinate space, and that object is a screen, a container shape, or one page of a slot. |
| `WidgetType` | `text`, `shape`, `bar`, `arc`, `indicator`, `graph`, `image`, `slot`, `track_map`, `table` | Widget kind discriminator. Selects the compile-time widget descriptor used to build the widget. The order of these values indexes the generated traits table and the parser table, so a new type is appended rather than inserted. |

## Objects

### BoardConfiguration

| Property | Type | Default |
| --- | --- | --- |
| `board` | `BoardId` | `t_display_s3` |

### LedPaletteEntry

One colour a sprite's pixel digits name.

| Property | Type | Default |
| --- | --- | --- |
| `color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `#000000` |

### LedFrameTime

How long one frame of a looping picture stays.

| Property | Type | Default |
| --- | --- | --- |
| `ms` | integer, 0 or 50..60000 | `0` |

### LedSpriteConfiguration

A picture, or several frames of one, drawn on a matrix or along a strip. Stored palette-indexed at four bits a pixel and carried inside this document rather than uploaded, because a whole icon set is a few kilobytes: nothing to install, nothing to claim the serial link while it installs, no partition to add, and a template carries its artwork with it.

| Property | Type | Default |
| --- | --- | --- |
| `id` | string, max 31 bytes | empty |
| `width` | integer, 1..512 | `8` |
| `height` | integer, 1..16 | `8` |
| `frame_count` | integer, 1..16 | `1` |
| `palette` | array of [`LedPaletteEntry`](#ledpaletteentry), max 16 | absent |
| `pixels` | string, max 1024 bytes | empty |
| `frame_times` | array of [`LedFrameTime`](#ledframetime), max 16 | absent |

### LedPart

One run of a strip's lamps a layer covers, in the strip's own order.

| Property | Type | Default |
| --- | --- | --- |
| `from` | integer, 0..512 | `0` |
| `count` | integer, 1..512 | `1` |
| `reversed` | boolean | `false` |

### LedColorRule

One colour a layer takes while its watched value matches, and how long and how steadily it takes it. The first rule that holds describes the layer and the rest are skipped, the way a widget's styling rules resolve one appearance - unlike the gate above, which selects whether the layer paints at all. Whatever a rule leaves unset stays as the layer authored it.

| Property | Type | Default |
| --- | --- | --- |
| `op` | `ConditionOperator` | `at_or_above` |
| `value` | number | `0` |
| `color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `background_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `blink_ms` | integer, 0 or 100..5000 | `0` |
| `hold_ms` | integer, 0..10000 | `0` |

### LedCondition

One rule of a layer's gate or of a group: a comparison over a value, or the moment a value moves. Each may read a field of its own, so one layer can wait for the brake and the speed together.

| Property | Type | Default |
| --- | --- | --- |
| `binding` | string, max 3 bytes on the board and 39 in files | empty |
| `hysteresis` | number | `0` |
| `event` | `LedEvent` | `none` |
| `op` | `ConditionOperator` | `at_or_above` |
| `value` | number | `0` |

### LedGroup

Layers that light together, on every output that names the group. A layer paints while its own gate and its group both hold.

| Property | Type | Default |
| --- | --- | --- |
| `id` | string, max 31 bytes | empty |
| `enabled` | boolean | `true` |
| `condition_match` | `LedConditionMatch` | `any` |
| `conditions` | array of [`LedCondition`](#ledcondition), max 4 | absent |
| `hold_ms` | integer, 0..10000 | `0` |
| `hidden_profiles` | integer, 0..255 | `0` |

### LedProfile

One choice among the layer groups, for a game, a car or a taste. Its number is its place in the list, counted from 1.

| Property | Type | Default |
| --- | --- | --- |
| `name` | string, max 31 bytes | empty |

### OwnField

A field the author made out of SimHub (ADR 0055). The SimHub plugin reads the definition and sends the value under the id; the board knows only the entry of its field table.

| Property | Type | Default |
| --- | --- | --- |
| `id` | string, max 2 bytes | empty |
| `name` | string, max 47 bytes | empty |
| `source` | `OwnFieldSource` | `property` |
| `expression` | string, max 1023 bytes | empty |
| `rate` | `OwnFieldRate` | `normal` |

### LedProfileChoice

The profile of one game, or of one car in it. A row that names the car is asked before the row of its game.

| Property | Type | Default |
| --- | --- | --- |
| `game` | string, max 47 bytes | empty |
| `car` | string, max 95 bytes | empty |
| `car_name` | string, max 95 bytes | empty |
| `profile` | integer, 1..8 | `1` |

### LedProfilesConfiguration

Which layer groups show, chosen by the game and the car or by a button. The SimHub plugin reads the choices and sends the number they give as input.led_profile; the board shows that profile until the number changes, and the next_led_profile action moves on from it.

| Property | Type | Default |
| --- | --- | --- |
| `fallback` | integer, 1..8 | `1` |
| `profiles` | array of [`LedProfile`](#ledprofile), max 8 | absent |
| `choices` | array of [`LedProfileChoice`](#ledprofilechoice), max 32 | absent |

### LedEffect

One layer of an output's picture. Every layer whose gate holds paints, and where two cover the same lamp the one that lit most recently wins it, so a flag comes up over shift lights whatever order the two were authored in. This is deliberately the opposite of a widget's styling rules, where the first match wins and the rest are skipped: a widget resolves one appearance for one object, while an output composes a picture out of many independent things being true at once.

Also carries the properties of [`ValueRange`](#valuerange), flattened: they are plain properties of this object in JSON.

| Property | Type | Default |
| --- | --- | --- |
| `type` | `LedEffectType` | `solid` |
| `id` | string, max 15 bytes | empty |
| `parts` | array of [`LedPart`](#ledpart), max 16 | absent |
| `layout` | `LedPartLayout` | `joined` |
| `panel_mask` | string, max 64 bytes | empty |
| `source` | [`ValueSourceConfiguration`](#valuesourceconfiguration) | absent |
| `gate` | `LedGate` | `always` |
| `condition_source` | [`ValueSourceConfiguration`](#valuesourceconfiguration) | absent |
| `group` | string, max 31 bytes | empty |
| `conditions` | array of [`LedCondition`](#ledcondition), max 4 | absent |
| `condition_match` | `LedConditionMatch` | `any` |
| `hysteresis` | number | `0` |
| `hold_ms` | integer, 0..10000 | `0` |
| `fade_ms` | integer, 0..5000 | `0` |
| `blink_ms` | integer, 0 or 100..5000 | `0` |
| `mirrored` | boolean | `false` |
| `inverted` | boolean | `false` |
| `color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `#FFFFFF` |
| `background_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `background_everywhere` | boolean | `false` |
| `color_rules` | array of [`LedColorRule`](#ledcolorrule), max 4 | absent |
| `stops` | array of [`ColorStop`](#colorstop), max 4 | absent |
| `steps` | array of [`IndicatorSegment`](#indicatorsegment), max 16 | absent |
| `partial_lamp` | boolean | `false` |
| `animation` | `LedAnimationKind` | `rainbow` |
| `speed_ms` | integer, 50..60000 | `1000` |
| `span` | integer, 1..64 | `3` |
| `sprite` | string, max 31 bytes | empty |
| `sprite_frame` | integer, 0..16 | `0` |
| `sprite_scaled` | boolean | `false` |
| `sprite_loop` | boolean | `false` |
| `sprite_blend` | boolean | `true` |
| `text` | string, max 31 bytes | empty |
| `font` | `LedFont` | `regular_4x6` |
| `lettering` | `LedLettering` | `digits` |

### LedSegmentConfiguration

One straight run of a strip's physical arrangement: how many lamps continue in which direction across the mounting. The runs together must account for every lamp the strip drives, so the description and the wire can never disagree about how many lamps there are. Nothing on the device reads them - the strip is clocked out in wire order whatever shape it is bent into - but they travel in the document so a configuration carries its own picture of where each lamp sits.

| Property | Type | Default |
| --- | --- | --- |
| `count` | integer, 1..512 | `1` |
| `direction` | `LedSegmentDirection` | `right` |

### HardwareDeviceConfiguration

One peripheral beyond the display, on its own data pin. A strip is a line of lamps and needs only a count; a matrix is a grid whose wiring has to be described before a picture lands the right way up. They are separate devices rather than segments of a shared chain, so each spends a pin and a transmit channel of its own, and neither can disturb the other's lamp numbering.

| Property | Type | Default |
| --- | --- | --- |
| `type` | `HardwareDeviceType` | `rgb_strip` |
| `id` | string, max 15 bytes | empty |
| `pin` | integer | `-1` |
| `chip` | `LedChip` | `ws2812b` |
| `color_order` | `LedColorOrder` | `grb` |
| `brightness` | integer, 0..255 | `128` |
| `gamma` | boolean | `true` |
| `current_limit_ma` | integer, 0 or 100..20000 | `0` |
| `count` | integer, 1..512 | `1` |
| `segments` | array of [`LedSegmentConfiguration`](#ledsegmentconfiguration), max 8 | absent |
| `width` | integer, 1..16 | `8` |
| `height` | integer, 1..16 | `8` |
| `order` | `MatrixOrder` | `serpentine` |
| `origin` | `MatrixOrigin` | `top_left` |
| `rotation_deg` | integer, 0..270 | `0` |
| `effects` | array of [`LedEffect`](#ledeffect), max 48 | absent |
| `sprites` | array of [`LedSpriteConfiguration`](#ledspriteconfiguration), max 20 | absent |

### UartTelemetryConfiguration

| Property | Type | Default |
| --- | --- | --- |
| `port` | integer | `0` |
| `tx_pin` | integer | `43` |
| `rx_pin` | integer | `44` |
| `baud_rate` | integer, 9600..2000000 | `921600` |
| `silence_esp_logs` | boolean | `true` |

### TelemetryTransportConfiguration

| Property | Type | Default |
| --- | --- | --- |
| `id` | `TelemetryTransportId` | `board_default` |
| `uart` | [`UartTelemetryConfiguration`](#uarttelemetryconfiguration) | absent |

### WidgetPlacement

Absolute geometry in logical screen pixels.

| Property | Type | Default |
| --- | --- | --- |
| `x` | integer | `0` |
| `y` | integer | `0` |
| `width` | integer | `0` |
| `height` | integer | `0` |

### WidgetInsets

Space held clear inside the widget's box, outside whatever it draws. The padding and the border together must leave an interior, so the effective bound is the placement rather than each property's own maximum.

| Property | Type | Default |
| --- | --- | --- |
| `left` | integer, 0..65535 | `0` |
| `top` | integer, 0..65535 | `0` |
| `right` | integer, 0..65535 | `0` |
| `bottom` | integer, 0..65535 | `0` |

### WidgetBorder

| Property | Type | Default |
| --- | --- | --- |
| `color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `#AEAEAE` |
| `width_px` | integer, 0..240 | `0` |
| `radius_px` | integer, 0..480 | `0` |

### WidgetValueStyle

| Property | Type | Default |
| --- | --- | --- |
| `font` | `FontSpec` | absent |
| `color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `#E8E8E8` |
| `alignment` | `TextAlignment` | `center` |
| `unavailable_text` | string, max 15 bytes | empty |
| `unavailable_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |

### ValueTransform

Stateless presentation transform. Absent means no transform is applied. The prefix and suffix belong to the transform rather than to one type, so they also apply to an untransformed value.

| Property | Type | Default |
| --- | --- | --- |
| `type` | `ValueTransformType` | `none` |
| `format` | see `TimeTransformConfig` | absent |
| `decimals` | see `NumberTransformConfig` | absent |
| `scale` | see `NumberTransformConfig` | absent |
| `offset` | see `NumberTransformConfig` | absent |
| `absolute` | see `NumberTransformConfig` | absent |
| `significant` | see `NumberTransformConfig` | absent |
| `prefix` | string, max 15 bytes | empty |
| `suffix` | string, max 15 bytes | empty |
| `unit` | string, max 3 bytes on the board and 39 in files | empty |

### ValueModifier

| Property | Type | Default |
| --- | --- | --- |
| `type` | `ValueModifierType` | `lap_timer` |

### ValueSourceConfiguration

A canonical telemetry binding with its modifier pipeline, consumed as a typed value. Carries no transform: the widgets that read one map it through a range or compare it, rather than presenting it as text.

| Property | Type | Default |
| --- | --- | --- |
| `binding` | string, max 3 bytes on the board and 39 in files | empty |
| `modifiers` | array of [`ValueModifier`](#valuemodifier), max 4 | absent |

### WidgetTitleStyle

The caption on a widget's frame. It is anchored to a point on the widget's outer box, moved from there by the offsets, and it cuts the frame line on whichever border it ends up crossing.

| Property | Type | Default |
| --- | --- | --- |
| `text` | string, max 15 bytes | empty |
| `source` | [`ValueSourceConfiguration`](#valuesourceconfiguration) | absent |
| `font` | `FontSpec` | absent |
| `color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `#E8E8E8` |
| `alignment` | `TextAlignment` | `top_center` |
| `offset_x_px` | integer, -32768..32767 | `0` |
| `offset_y_px` | integer, -32768..32767 | `0` |
| `border_gap` | boolean | `true` |
| `gap_padding_px` | integer, 0..240 | `4` |

### ColorStop

One anchor of a colour ramp.

| Property | Type | Default |
| --- | --- | --- |
| `at` | number | `0` |
| `color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `#E8E8E8` |

### ColorRamp

A colour interpolated from the watched source rather than switched by a threshold. It is the base layer: a matching rule paints over it, and with no stops the authored colour stands.

| Property | Type | Default |
| --- | --- | --- |
| `target` | `ColorRampTarget` | `content` |
| `stops` | array of [`ColorStop`](#colorstop), max 4 | absent |

### WidgetAction

Navigation a tap performs. Carried by every widget, so a tap target is either a readout that doubles as a button or a rectangle of the screen — including an empty transparent shape, which is an invisible touch zone.

| Property | Type | Default |
| --- | --- | --- |
| `type` | `WidgetActionType` | `none` |
| `screen` | string, max 15 bytes | empty |

### WidgetCondition

One styling rule. The first rule whose comparison holds describes the widget; whatever it leaves unset stays as the widget's static style, and a transparent colour means unset rather than see-through.

| Property | Type | Default |
| --- | --- | --- |
| `op` | `ConditionOperator` | `at_or_above` |
| `value` | number | `0` |
| `color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `background_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `border_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `title_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `hidden` | boolean | `false` |
| `blink_ms` | integer, 0 or 100..5000 | `0` |
| `hold_ms` | integer, 0..10000 | `0` |

### ValueCondition

One selection rule: a comparison over a watched value, and nothing else. Kept apart from a widget's styling rules because selecting and describing are different questions — a slot page is raised by one of these, and an LED effect is gated by one, while how long either then lasts belongs to the thing selected rather than to the rule that selected it.

| Property | Type | Default |
| --- | --- | --- |
| `op` | `ConditionOperator` | `at_or_above` |
| `value` | number | `0` |

### TextSourceConfiguration

One canonical telemetry source of a text widget, consumed through a pre-bound typed callback. Its transform affixes are what separate it from the next source, so composing several needs no format string.

| Property | Type | Default |
| --- | --- | --- |
| `binding` | string, max 3 bytes on the board and 39 in files | empty |
| `modifiers` | array of [`ValueModifier`](#valuemodifier), max 4 | absent |
| `transform` | [`ValueTransform`](#valuetransform) | absent |
| `smooth` | boolean | `true` |

### WidgetFrame

What every widget type owns regardless of what it draws: where it sits, how it is boxed, and the rules that restyle it. Flattened into each widget, so these are plain widget properties on the wire.

| Property | Type | Default |
| --- | --- | --- |
| `id` | string, max 15 bytes | empty |
| `placement` | [`WidgetPlacement`](#widgetplacement) | absent |
| `z_index` | integer, -32768..32767 | `0` |
| `padding` | [`WidgetInsets`](#widgetinsets) | absent |
| `border` | [`WidgetBorder`](#widgetborder) | absent |
| `title` | [`WidgetTitleStyle`](#widgettitlestyle) | absent |
| `background_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `background_grad_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `background_grad_dir` | `GradientDirection` | `vertical` |
| `background_inset_px` | integer, 0..65535 | `0` |
| `fill_corners` | `FillCorners` | `rounded` |
| `action` | [`WidgetAction`](#widgetaction) | absent |
| `condition_source` | [`ValueSourceConfiguration`](#valuesourceconfiguration) | absent |
| `color_ramp` | [`ColorRamp`](#colorramp) | absent |
| `conditions` | array of [`WidgetCondition`](#widgetcondition), max 4 | absent |

### TextWidgetConfiguration

Reusable telemetry text widget. Renders its ordered sources as one string.

Also carries the properties of [`WidgetFrame`](#widgetframe), flattened: they are plain properties of this object in JSON.

| Property | Type | Default |
| --- | --- | --- |
| `type` | `WidgetType`, fixed `text` | required |
| `sources` | array of [`TextSourceConfiguration`](#textsourceconfiguration), max 3 | absent |
| `value` | [`WidgetValueStyle`](#widgetvaluestyle) | absent |

### ValueRange

Input window a widget maps its source through. The fraction is clamped, so a value outside the window reads as full or empty rather than overflowing.

| Property | Type | Default |
| --- | --- | --- |
| `minimum` | number | `0` |
| `maximum` | number | `1` |

### BarWidgetConfiguration

One telemetry source drawn as a filled proportion of the widget. The frame background is the track the fill runs over, so a bar needs no track colour of its own.

Also carries the properties of [`WidgetFrame`](#widgetframe) and [`ValueRange`](#valuerange), flattened: they are plain properties of this object in JSON.

| Property | Type | Default |
| --- | --- | --- |
| `type` | `WidgetType`, fixed `bar` | required |
| `source` | [`ValueSourceConfiguration`](#valuesourceconfiguration) | absent |
| `origin` | number | `0` |
| `orientation` | `BarOrientation` | `horizontal` |
| `inverted` | boolean | `false` |
| `fill_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `#38BDF8` |
| `fill_grad_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `fill_grad_mid_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |

### ArcWidgetConfiguration

One telemetry source swept around an arc. The track is the arc's own background, so a gauge needs no shape behind it.

Also carries the properties of [`WidgetFrame`](#widgetframe) and [`ValueRange`](#valuerange), flattened: they are plain properties of this object in JSON.

| Property | Type | Default |
| --- | --- | --- |
| `type` | `WidgetType`, fixed `arc` | required |
| `source` | [`ValueSourceConfiguration`](#valuesourceconfiguration) | absent |
| `center_angle_deg` | integer, 0..359 | `270` |
| `sector_deg` | integer, 1..360 | `270` |
| `thickness_px` | integer, 1..65535 | `8` |
| `radius_px` | integer, 0 or 1..2048 | `0` |
| `x_offset_px` | integer, -2048..2048 | `0` |
| `y_offset_px` | integer, -2048..2048 | `0` |
| `centering` | `RingCentering` | `circle` |
| `track_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `fill_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `#38BDF8` |
| `fill_grad_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `fill_grad_mid_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `mark` | `ArcMark` | `ring` |
| `inverted` | boolean | `false` |

### IndicatorSegment

One lamp in an indicator strip.

| Property | Type | Default |
| --- | --- | --- |
| `threshold` | number | `0` |
| `color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `#00C853` |

### IndicatorWidgetConfiguration

A row or ring of lamps that light as one telemetry source climbs its range: shift lights, a rev strip, the rev ring around a dial.

Also carries the properties of [`WidgetFrame`](#widgetframe) and [`ValueRange`](#valuerange), flattened: they are plain properties of this object in JSON.

| Property | Type | Default |
| --- | --- | --- |
| `type` | `WidgetType`, fixed `indicator` | required |
| `source` | [`ValueSourceConfiguration`](#valuesourceconfiguration) | absent |
| `shape` | `IndicatorShape` | `strip` |
| `orientation` | `BarOrientation` | `horizontal` |
| `center_angle_deg` | integer, 0..359 | `270` |
| `sector_deg` | integer, 1..360 | `270` |
| `thickness_px` | integer, 1..65535 | `8` |
| `radius_px` | integer, 0 or 1..2048 | `0` |
| `x_offset_px` | integer, -2048..2048 | `0` |
| `y_offset_px` | integer, -2048..2048 | `0` |
| `centering` | `RingCentering` | `circle` |
| `segment_gap_px` | integer, 0..65535 | `4` |
| `segment_radius_px` | integer, 0..65535 | `0` |
| `inverted` | boolean | `false` |
| `off_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `blink_threshold` | number | `2` |
| `blink_ms` | integer, 0 or 100..5000 | `0` |
| `segments` | array of [`IndicatorSegment`](#indicatorsegment), max 16 | absent |

### GraphTraceConfiguration

A second or third source drawn on the same plot as the graph's own. It carries a window of its own, because a trace of speed beside one of throttle would otherwise flatten against an edge, and a colour of its own, because that is what tells the two apart.

Also carries the properties of [`ValueRange`](#valuerange), flattened: they are plain properties of this object in JSON.

| Property | Type | Default |
| --- | --- | --- |
| `source` | [`ValueSourceConfiguration`](#valuesourceconfiguration) | absent |
| `line_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `#38BDF8` |

### GraphWidgetConfiguration

A rolling trace of one telemetry source, plus up to two more drawn over the same plot. The history is presentation state the widget samples for itself; it is not a telemetry value and nothing else can read it.

Also carries the properties of [`WidgetFrame`](#widgetframe) and [`ValueRange`](#valuerange), flattened: they are plain properties of this object in JSON.

| Property | Type | Default |
| --- | --- | --- |
| `type` | `WidgetType`, fixed `graph` | required |
| `source` | [`ValueSourceConfiguration`](#valuesourceconfiguration) | absent |
| `point_count` | integer, 2..128 | `64` |
| `sample_interval_ms` | integer, 1..65535 | `100` |
| `line_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `#38BDF8` |
| `line_width_px` | integer, 1..65535 | `2` |
| `sweep` | boolean | `false` |
| `traces` | array of [`GraphTraceConfiguration`](#graphtraceconfiguration), max 2 | absent |

### ImageWidgetConfiguration

An uploaded image drawn inside the frame. Neither scaled nor rotated: the configurator converts each image to the size it is drawn at, which also keeps the accelerated draw path on the ESP32-P4. It binds telemetry only to choose between the frames of a sprite sheet; its styling rules can still hide it, flash it or recolour it.

Also carries the properties of [`WidgetFrame`](#widgetframe), flattened: they are plain properties of this object in JSON.

| Property | Type | Default |
| --- | --- | --- |
| `type` | `WidgetType`, fixed `image` | required |
| `image` | string, max 31 bytes | empty |
| `sprite_frame` | integer, 0..64 | `0` |
| `sprite_frame_source` | [`ValueSourceConfiguration`](#valuesourceconfiguration) | absent |
| `sprite_loop` | boolean | `false` |
| `speed_ms` | integer, 16..60000 | `100` |
| `recolor` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `recolor_opa` | integer, 0..255 | `255` |

### TableRowSource

One row of a table: a packed text field whose cells are separated by |.

| Property | Type | Default |
| --- | --- | --- |
| `binding` | string, max 3 bytes on the board and 39 in files | empty |

### TableColumn

One column of a table: which cell of each row it shows and where.

| Property | Type | Default |
| --- | --- | --- |
| `cell` | integer, 1..16 | `1` |
| `x_px` | integer, 0..2048 | `0` |
| `width_px` | integer, 1..2048 | `40` |
| `alignment` | `TextAlignment` | `center` |
| `font` | `FontSpec` | absent |
| `color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `#FFFFFF` |
| `class_fill` | boolean | `false` |
| `state_cell` | integer, 0..16 | `0` |
| `state_0_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `state_1_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `state_2_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |

### TableWidgetConfiguration

Rows of packed text fields drawn as columns, such as a standings table (ADR 0050). The widget sorts nothing: each row shows the field it is bound to, and a row whose field is empty draws nothing.

Also carries the properties of [`WidgetFrame`](#widgetframe), flattened: they are plain properties of this object in JSON.

| Property | Type | Default |
| --- | --- | --- |
| `type` | `WidgetType`, fixed `table` | required |
| `rows` | array of [`TableRowSource`](#tablerowsource), max 12 | absent |
| `columns` | array of [`TableColumn`](#tablecolumn), max 8 | absent |
| `row_height_px` | integer, 4..400 | `24` |
| `row_gap_px` | integer, 0..200 | `2` |
| `row_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `player_cell` | integer, 0..16 | `0` |
| `player_row_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `player_text_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `class_cell` | integer, 0..16 | `0` |
| `class_1_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `class_2_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `class_3_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `class_4_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |

### TrackMapWidgetConfiguration

The outline of the track being driven, with the player and the other cars on it. The SimHub plugin sends SimHub's own map of the track with every car's place on the lap, so the widget binds no telemetry of its own; until an outline arrives the cars run around a ring. ADR 0043.

Also carries the properties of [`WidgetFrame`](#widgetframe), flattened: they are plain properties of this object in JSON.

| Property | Type | Default |
| --- | --- | --- |
| `type` | `WidgetType`, fixed `track_map` | required |
| `line_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `#6B7280` |
| `line_width_px` | integer, 1..16 | `3` |
| `sector_mark_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `pit_lane_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `finish_line_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `car_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `#E5E7EB` |
| `car_size_px` | integer, 2..32 | `8` |
| `player_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `#C27BFF` |
| `player_size_px` | integer, 2..48 | `12` |
| `player_border_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `ahead_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `behind_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `lapping_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `lapped_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `pit_car_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `class_1_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `class_2_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `class_3_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `class_4_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `fit_rotation` | boolean | `true` |
| `rotation_deg` | integer, 0..359 | `0` |
| `refresh_ms` | integer, 20..1000 | `25` |
| `view` | `TrackMapView` | `whole` |
| `follow_zoom_percent` | integer, 100..600 | `300` |
| `source` | [`ValueSourceConfiguration`](#valuesourceconfiguration) | absent |
| `zoom_out_from` | integer, 0..65535 | `100` |
| `zoom_out_to` | integer, 0..65535 | `300` |
| `zoom_out_percent` | integer, 0..90 | `0` |
| `position_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `player_position_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `kTransparentColor` (no background) |
| `position_font` | `FontSpec` | absent |

### ShapeWidgetConfiguration

Panels, dividers and backing plates, and the widget that draws while holding other widgets. The frame is the whole widget: it binds no telemetry of its own, but its styling rules can still hide it or flash it, and a line is a thin rectangle. A shape with widgets is a container — its children are placed relative to its box and cut off at it, unless clip_children says otherwise.

Also carries the properties of [`WidgetFrame`](#widgetframe), flattened: they are plain properties of this object in JSON.

| Property | Type | Default |
| --- | --- | --- |
| `type` | `WidgetType`, fixed `shape` | required |
| `kind` | `ShapeKind` | `rectangle` |
| `clip_children` | boolean | `true` |
| `widgets` | array of [`TextWidgetConfiguration`](#textwidgetconfiguration), [`ShapeWidgetConfiguration`](#shapewidgetconfiguration), [`BarWidgetConfiguration`](#barwidgetconfiguration), [`ArcWidgetConfiguration`](#arcwidgetconfiguration), [`IndicatorWidgetConfiguration`](#indicatorwidgetconfiguration), [`GraphWidgetConfiguration`](#graphwidgetconfiguration), [`ImageWidgetConfiguration`](#imagewidgetconfiguration), [`TrackMapWidgetConfiguration`](#trackmapwidgetconfiguration), [`TableWidgetConfiguration`](#tablewidgetconfiguration), max 32, discriminated by `type` | absent |

### SlotPageConfiguration

One page of a slot: a set of widgets that share the slot's box and are shown or hidden together. A page has no geometry, no frame and no styling of its own — it is the slot's box, and its widgets are placed relative to it. Pages the tap cycles are the loop; a page with a trigger is raised over the loop while its event lasts, and the first such page in this array wins when several fire at once.

| Property | Type | Default |
| --- | --- | --- |
| `in_loop` | boolean | `true` |
| `loop_while` | boolean | `false` |
| `trigger` | `SlotTrigger` | `none` |
| `source` | [`ValueSourceConfiguration`](#valuesourceconfiguration) | absent |
| `duration_ms` | integer, 0..10000 | `0` |
| `duration_from` | `SlotDurationFrom` | `rule_end` |
| `change_step` | number | `0` |
| `dismiss` | `SlotDismiss` | `next_event` |
| `dismiss_ms` | integer, 0..600000 | `0` |
| `conditions` | array of [`ValueCondition`](#valuecondition), max 4 | absent |
| `widgets` | array of [`TextWidgetConfiguration`](#textwidgetconfiguration), [`ShapeWidgetConfiguration`](#shapewidgetconfiguration), [`BarWidgetConfiguration`](#barwidgetconfiguration), [`ArcWidgetConfiguration`](#arcwidgetconfiguration), [`IndicatorWidgetConfiguration`](#indicatorwidgetconfiguration), [`GraphWidgetConfiguration`](#graphwidgetconfiguration), [`ImageWidgetConfiguration`](#imagewidgetconfiguration), [`TrackMapWidgetConfiguration`](#trackmapwidgetconfiguration), [`TableWidgetConfiguration`](#tablewidgetconfiguration), max 32, discriminated by `type` | absent |

### SlotWidgetConfiguration

An area of a screen that switches what it shows. It draws nothing of its own — no background, border, caption or styling rules, all of which are rejected rather than ignored — and exists only to hold pages. A tap cycles the pages in the loop; a page whose trigger fires is raised over them for its duration and then hands the slot back to the loop page that was showing. A slot is authored directly on a screen: it holds containers rather than living inside one.

Also carries the properties of [`WidgetFrame`](#widgetframe), flattened: they are plain properties of this object in JSON.

| Property | Type | Default |
| --- | --- | --- |
| `type` | `WidgetType`, fixed `slot` | required |
| `clip_children` | boolean | `true` |
| `home_after_ms` | integer, 0..600000 | `0` |
| `pages` | array of [`SlotPageConfiguration`](#slotpageconfiguration), max 8 | absent |

### ScreenConfiguration

One dashboard screen: the coordinate space its widgets are placed in, and the order they stack in. The widgets themselves live in the dashboard's pool; a screen names them by reference. Widgets authored directly on the screen appear in its own reference table, and widgets authored inside a container shape appear in that shape's.

| Property | Type | Default |
| --- | --- | --- |
| `id` | string, max 15 bytes | empty |
| `background_color` | string `#RRGGBB`, or `#AARRGGBB` with alpha first as SimHub writes it | `#000000` |
| `in_loop` | boolean | `true` |
| `widgets` | array of [`TextWidgetConfiguration`](#textwidgetconfiguration), [`ShapeWidgetConfiguration`](#shapewidgetconfiguration), [`BarWidgetConfiguration`](#barwidgetconfiguration), [`ArcWidgetConfiguration`](#arcwidgetconfiguration), [`IndicatorWidgetConfiguration`](#indicatorwidgetconfiguration), [`GraphWidgetConfiguration`](#graphwidgetconfiguration), [`ImageWidgetConfiguration`](#imagewidgetconfiguration), [`SlotWidgetConfiguration`](#slotwidgetconfiguration), [`TrackMapWidgetConfiguration`](#trackmapwidgetconfiguration), [`TableWidgetConfiguration`](#tablewidgetconfiguration), max 255, discriminated by `type` | absent |

### LayerScreen

One screen a shared layer is drawn on, and where. The offset moves the whole layer on that screen, so a column that sits elsewhere on one screen is still one set of widgets.

| Property | Type | Default |
| --- | --- | --- |
| `screen` | string, max 15 bytes | empty |
| `x` | integer, -32768..32767 | `0` |
| `y` | integer, -32768..32767 | `0` |

### SharedLayerConfiguration

Widgets drawn above the widgets of several screens and composed once (ADR 0048, shared layers). Its widgets are placed in screen coordinates, as on a screen, and moved by the offset of the screen being shown. A slot on a layer is one slot on every screen, so its page and its control bindings are shared.

| Property | Type | Default |
| --- | --- | --- |
| `id` | string, max 15 bytes | empty |
| `screens` | array of [`LayerScreen`](#layerscreen), max 4 | absent |
| `widgets` | array of [`TextWidgetConfiguration`](#textwidgetconfiguration), [`ShapeWidgetConfiguration`](#shapewidgetconfiguration), [`BarWidgetConfiguration`](#barwidgetconfiguration), [`ArcWidgetConfiguration`](#arcwidgetconfiguration), [`IndicatorWidgetConfiguration`](#indicatorwidgetconfiguration), [`GraphWidgetConfiguration`](#graphwidgetconfiguration), [`ImageWidgetConfiguration`](#imagewidgetconfiguration), [`SlotWidgetConfiguration`](#slotwidgetconfiguration), [`TrackMapWidgetConfiguration`](#trackmapwidgetconfiguration), [`TableWidgetConfiguration`](#tablewidgetconfiguration), max 64, discriminated by `type` | absent |

### ControlBinding

One action a logical button performs on this dashboard. A button may carry several, performed in the order they are listed.

| Property | Type | Default |
| --- | --- | --- |
| `button` | integer, 1..16 | `1` |
| `action` | `ControlAction` | `next_screen` |
| `screen` | string, max 15 bytes | empty |
| `slot` | string, max 15 bytes | empty |
| `page` | integer, 1..8 | `1` |
| `wrap` | boolean | `true` |
| `repeat` | boolean | `false` |

### ControlSwitch

What the multi-position switch drives on this dashboard. Position N brings up page N of the slot, and a position past the slot's last page does nothing.

| Property | Type | Default |
| --- | --- | --- |
| `slot` | string, max 15 bytes | empty |

### ControlRule

A game event, or a silent link, that brings a screen forward: while the rule holds the screen is shown, and once it does not the dashboard goes back to the screen it left, unless a button moved it in the meantime. The first rule that holds wins.

| Property | Type | Default |
| --- | --- | --- |
| `screen` | string, max 15 bytes | empty |
| `trigger` | `ControlTrigger` | `conditions` |
| `source` | [`ValueSourceConfiguration`](#valuesourceconfiguration) | absent |
| `conditions` | array of [`ValueCondition`](#valuecondition), max 4 | absent |

### ControlsConfiguration

What the logical buttons do on this dashboard, the rules that switch screens on game events, and where it goes after a while without presses. Which PC input or board key is which logical button belongs to the modules document's inputs, so changing the dashboard keeps that wiring and a template can bring its own actions.

| Property | Type | Default |
| --- | --- | --- |
| `bindings` | array of [`ControlBinding`](#controlbinding), max 32 | absent |
| `more_bindings` | array of [`ControlBinding`](#controlbinding), max 32 | absent |
| `switch` | [`ControlSwitch`](#controlswitch) | absent |
| `rules` | array of [`ControlRule`](#controlrule), max 4 | absent |
| `home_screen` | string, max 15 bytes | empty |
| `home_after_ms` | integer, 0..600000 | `0` |

### TelemetryFieldEntry

One field a document reads, as the configurator writes it for the board from the catalog: the board needs no catalog of its own (ADR 0051).

| Property | Type | Default |
| --- | --- | --- |
| `wire` | string, max 3 bytes on the board and 39 in files | empty |
| `type` | `TelemetryFieldType` | `float32` |
| `derived` | `DerivedFieldRule` | `none` |
| `argument` | integer, 0..63 | `0` |
| `source` | string, max 3 bytes on the board and 39 in files | empty |
| `binding` | string, max 3 bytes on the board and 39 in files | empty |

### FieldLabel

The word one code of a field shows as.

| Property | Type | Default |
| --- | --- | --- |
| `code` | integer | `0` |
| `text` | string, max 15 bytes | empty |

### FieldLabelSet

The words a coded field shows as wherever a text or an LED text shows it; a code with no label shows as its number (ADR 0051).

| Property | Type | Default |
| --- | --- | --- |
| `field` | string, max 3 bytes on the board and 39 in files | empty |
| `labels` | array of [`FieldLabel`](#fieldlabel), max 12 | absent |

### UnitChoice

One conversion of a unit set, applied as value * scale + offset in place of the number transform's own.

| Property | Type | Default |
| --- | --- | --- |
| `scale` | number | `1` |
| `offset` | number | `0` |

### UnitSet

The conversions a units field picks between: choice n applies while the field holds n, and a value with no choice keeps the transform's own scale and offset (ADR 0051).

| Property | Type | Default |
| --- | --- | --- |
| `field` | string, max 3 bytes on the board and 39 in files | empty |
| `choices` | array of [`UnitChoice`](#unitchoice), max 4 | absent |

### DashboardConfiguration

Owns the typed widget storage as one pool shared by every screen; a screen holds only an ordered list of references into it. A screen therefore costs its reference table rather than a full set of widget arrays.

| Property | Type | Default |
| --- | --- | --- |
| `transition` | `ScreenTransition` | `slide` |
| `smoothing` | `ValueSmoothing` | `off` |
| `controls` | [`ControlsConfiguration`](#controlsconfiguration) | absent |
| `screens` | array of [`ScreenConfiguration`](#screenconfiguration), max 4 | absent |
| `shared_layers` | array of [`SharedLayerConfiguration`](#sharedlayerconfiguration), max 4 | absent |
| `fields` | array of [`TelemetryFieldEntry`](#telemetryfieldentry), max 255 | absent |
| `labels` | array of [`FieldLabelSet`](#fieldlabelset), max 16 | absent |
| `units` | array of [`UnitSet`](#unitset), max 8 | absent |

### InputSource

One input: a PC input, named as SimHub's Controls and events list shows it, or board:key<N> for key N on the board itself, counted from 1 as the board numbers its keys.

| Property | Type | Default |
| --- | --- | --- |
| `id` | string, max 95 bytes | empty |

### InputButton

One logical button: what it is called and the inputs that press it. Its number is its place in the list, counted from 1.

| Property | Type | Default |
| --- | --- | --- |
| `name` | string, max 23 bytes | empty |
| `sources` | array of [`InputSource`](#inputsource), max 4 | absent |

### InputSwitch

The multi-position switch: one PC input per position, the first being position 1.

| Property | Type | Default |
| --- | --- | --- |
| `positions` | array of [`InputSource`](#inputsource), max 12 | absent |

### InputsConfiguration

Which inputs press the logical buttons, and which PC inputs set the switch. The configurator and the SimHub plugin read the PC inputs, which the plugin turns into the input.buttons and input.switch fields; the board reads only the board:key<N> sources and keeps the rest in its document unread.

| Property | Type | Default |
| --- | --- | --- |
| `buttons` | array of [`InputButton`](#inputbutton), max 16 | absent |
| `switch` | [`InputSwitch`](#inputswitch) | absent |

### ApplicationConfiguration

Also carries the properties of [`BoardConfiguration`](#boardconfiguration), flattened: they are plain properties of this object in JSON.

| Property | Type | Default |
| --- | --- | --- |
| `hardware` | array of [`HardwareDeviceConfiguration`](#hardwaredeviceconfiguration), max 4 | absent |
| `more_hardware` | array of [`HardwareDeviceConfiguration`](#hardwaredeviceconfiguration), max 4 | absent |
| `led_groups` | array of [`LedGroup`](#ledgroup), max 16 | absent |
| `led_profiles` | [`LedProfilesConfiguration`](#ledprofilesconfiguration) | absent |
| `inputs` | [`InputsConfiguration`](#inputsconfiguration) | absent |
| `own_fields` | array of [`OwnField`](#ownfield), max 32 | absent |
| `fields` | array of [`TelemetryFieldEntry`](#telemetryfieldentry), max 64 | absent |
| `labels` | array of [`FieldLabelSet`](#fieldlabelset), max 8 | absent |
| `telemetry_transport` | [`TelemetryTransportConfiguration`](#telemetrytransportconfiguration) | absent |
| `dashboard` | [`DashboardConfiguration`](#dashboardconfiguration) | absent |

## Validation errors

| Token | Meaning |
| --- | --- |
| `none` | No error. |
| `malformed` | Not parseable JSON, oversized payload, or trailing content. |
| `unsupported_schema` | Stored record uses a schema version this firmware does not accept. |
| `invalid_board` | Missing or unknown board identifier. |
| `board_mismatch` | Board identifier does not match the firmware build. |
| `invalid_hardware` | Hardware list is malformed, holds more devices than the board can drive, or an entry is not a peripheral this firmware knows. |
| `invalid_led_pin` | LED output names a pin this board does not offer, or two outputs name the same one. |
| `invalid_led_sprite` | LED sprite geometry, palette or pixel digits do not agree, or an effect names a sprite that is not declared. |
| `invalid_transport` | Unknown transport or one the board does not support. |
| `invalid_uart` | UART pins do not match the board or baud rate is out of range. |
| `invalid_module` | Peripheral segment or effect is out of range, names a segment its chain does not have, or carries a property its kind has none of. |
| `invalid_screen` | Screen section is malformed, the screen count is out of range, or two screens share an id. |
| `invalid_dashboard` | Dashboard section is malformed or references an absent module. |
| `invalid_widget` | Widget property is malformed, out of range, entirely off the display, nested deeper than kMaximumNestingDepth, or names an id another widget already holds. |
| `invalid_slot` | Slot widget carries an appearance it has none of, was authored somewhere other than a screen, or holds no page the tap can reach. |
| `invalid_slot_page` | Slot page is malformed, or its trigger and its source, rules and duration do not agree. |
| `unknown_property` | Property name is not part of this schema version. |
| `duplicate_property` | Property appears more than once in the same object. |
| `out_of_range` | Value is well formed but outside the range, longer than the text, or holds more entries than the property can hold. |
| `unknown_value` | Text is well formed but names none of the values the property accepts. |
| `invalid_control` | A button action, the switch, a control rule or the home screen names a screen, slot or page that is not there, or carries a target its action has none of. |
