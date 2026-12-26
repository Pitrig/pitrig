# ADR 0038: PC Buttons Drive the Board

Status: Accepted. Builds on [ADR 0020](0020-screen-navigation.md) and
[ADR 0021](0021-widget-groups-and-slots.md), whose screens and slots the
buttons now move, on [ADR 0024](0024-separate-configuration-documents.md), whose
documents carry the new sections, on
[ADR 0035](0035-simhub-plugin-feeds-the-board.md), whose plugin carries the
button states, and on [ADR 0029](0029-single-link-and-composite-usb-gamepad.md),
whose gamepad the board's own keys feed.

## Context

A driver changes screens and pages, dims the display or silences the lamps
mid-stint, and a touch screen is the wrong place for it with gloves on. The
buttons that matter — on the rim, a button box, a gamepad, the keyboard — are
on the PC, where SimHub already reads every one of them. A board has one serial
link and a telemetry catalog capped at 256 fields, 252 of which were taken.

## Decision

**Buttons travel as telemetry.** The plugin sends `input.buttons`, a bitmask of
16 logical buttons, and `input.switch`, the position of one multi-position
switch, in the ordinary line format. It sets them from its SimHub actions
`ButtonN` and `SwitchPositionN` and from the PC inputs the modules document
names, so the board never sees a device, and the catalog grows by two fields
rather than seventeen. An input the wiring of a board names reaches only that
board; a board with no wiring hears every input, and a SimHub action reaches
all. A tap shorter than 60 ms still lasts 60 ms, and an
action SimHub fires with no input held — an event, the web API — is a tap,
since no release follows it. While the configurator holds a board it sends the
draft's wiring with its request and the plugin uses that for the board, the
way live apply shows the draft's dashboard. The choices of an LED profile
(ADR 0030) come from what the board is running instead, since a profile's number
means its place in that list. The request also carries the button names and the
actions in the user's language, for the plugin's Board controls tab; without them
the plugin keeps the last ones it was told or reads both from the board's
documents. A condition's `bit_set` reads one logical button out of
`input.buttons`, so a widget or a lamp can follow one.

**The wiring and the actions live apart.** Which inputs press logical button N,
its name and the switch positions are the modules document's `inputs`. Firmware
accepts the section, keeps it in the stored payload and reads only the board's
own keys among the sources; the rest is marked `host_only` in the schema and
gets no structure. What the buttons do on a
dashboard is `dashboard.controls` — the actions, the slot the switch drives,
the rules that bring a screen forward on a game event and the idle return home
— with a return-home time per slot and a dismissal behaviour per slot page.
Changing the dashboard keeps the wiring. A template brings its own actions; one
without any keeps the previous actions that still apply to it.

**A board's own keys are logical buttons too.** The input driver contract gives
the keys a board carries itself, such as the T-Display-S3's two beside its USB
connector, as a count and a read of the held ones. A source `board:key<N>` in a
logical button of `inputs` is key N, counted from 1. Firmware reads these
sources into a mask of keys per button and nothing else of `inputs`, so it
refuses no document over them and a key the board lacks does nothing;
`@PR:INFO` reports `keys=<n>`. The `keys` component reads
them every 5 ms on an `esp_timer` and takes a state seen twice in a row; key 1 is
the upper key as the picture stands, so a display turned 180° swaps them. Every
change goes out as the buttons of the USB gamepad, key N as button N, whether a
dashboard uses the key or not, while native USB is the board's link.
`kMaximumBoardKeys` is 32, the gamepad's buttons, so more keys, a matrix or an
encoder's steps fit without another schema change. A key is a source id rather
than a field of its own, so the schema version stays and nothing earlier refuses
it: firmware that predates it never parses `inputs`, a configurator that
predates it shows the id as one more input, and the plugin takes it for an input
SimHub never reports, so a board with a key wired counts as wired and hears only
its own wiring.

**The board does the timing.** The `controls` module samples both fields every
10 ms on its own task, runs only while a dashboard has controls, and turns edges
into actions: one step per press, a repeat after 400 ms and then every 150 ms
for a binding that asks for it, held screens and pages until release. It adds
the board's keys to the plugin's buttons, so they work without SimHub. Telemetry
silent for 1.5 s releases every button the plugin holds, so a stopped plugin
never leaves one down. Rules take the first that holds and go back when it ends if the last screen
asked for was the rule's own, even when the switch had not landed yet; under a
rule screen that is out of the loop, a button moves the screen to go back to
instead. With no rule holding and no button down, a screen that only rules show and
that a rule opened goes back to the screen before the rule, or home, once; a
screen opened by a button or a touch stays. A rule with `trigger: telemetry_idle` holds
while no telemetry has arrived for `kTelemetryIdleMs` (2 s, the lamps' idle gate)
or none since start, which is the idle screen of a closed SimHub; SimHub keeps
sending while it is open, so the idle screen of a closed game compares
`session.game_running` instead. The dashboard returns home after its idle time,
where any screen change counts as activity; a session that starts again, seen as
`session.time_elapsed` running backwards, clears session dismissals.

**The module never touches LVGL.** Screens and slots are driven through
`controls::DashboardTarget`, which the dashboard composition implements with a
queue an LVGL timer drains, and LED commands are a `LedControl` event the
`rgb_leds` module scales its output by, or goes to the next LED profile on. The backlight dims through LEDC on the
pin each display driver names; its level is a two-byte settings record beside
the documents, written two seconds after the last step and read before the
display comes up, so a dimmed board never flashes at full brightness on boot.
The module does not write it: it hands the level to a `controls::SettingsPort`,
and the configuration control task stores it between two commands, and before
it answers `REBOOT`, so the module needs no configuration service and a save
never runs beside `RESET`.
LED brightness and the all-off switch last until the next restart.

## Consequences

- The catalog holds 254 of 256 fields, and buttons come from the plugin.
- A dashboard with controls costs one more task with a 3 KB stack, made the
  first time a dashboard has controls and kept until restart (ADR 0008).
- `RESET` erases the brightness with the documents and stores none until the
  board restarts, and a board on firmware older than schema 27 refuses
  `controls` like any unknown property.
- Hold and repeat timings are fixed in firmware rather than configured.
- The board's keys need firmware that reports `keys`; older firmware keeps the
  wiring and does nothing with it. A key wired both as `board:key<N>` and,
  through SimHub, as the board's own gamepad button presses twice on a tap
  shorter than the trip through the PC; the Controls page does not take that
  gamepad from SimHub while it authors a board with keys.
