# SimHub plugin

The Pitrig plugin runs inside SimHub, finds the Pitrig boards connected to the PC
and sends each one the telemetry its documents bind
([ADR 0035](adr/0035-simhub-plugin-feeds-the-board.md)). The configurator takes
over the board selected in it and passes the plugin's stream on
([ADR 0034](adr/0034-configurator-telemetry-bridge.md)); the plugin feeds the
others. It writes the line
format of [SimHub telemetry](simhub-custom-serial.md) and is the only source that
does; do not leave a SimHub Custom Serial device on the same port, because
whichever opens it first keeps it.

## Installing

The configurator's Windows installer copies `Pitrig.SimHub.dll` next to
`SimHubWPF.exe`. It finds SimHub in `C:\Program Files (x86)\SimHub` or through its
uninstall entry, asks for administrator rights once when that folder needs them,
and closes and restarts SimHub when it holds another version, so an older
configurator puts back its own older plugin. On its next start
SimHub asks to enable **Pitrig telemetry**; the plugin then appears in the left
menu as **Pitrig**. Uninstalling the configurator leaves the plugin in SimHub.
Its pages speak the language chosen on the configurator's Info page, else the
Windows display language, and change after SimHub restarts.

By hand: close SimHub, copy the DLL attached to the release next to
`SimHubWPF.exe`, and unblock it under the file's properties.

## Finding boards

The plugin lists the COM ports from the registry once a second and opens a
`303A:4001` port — a board on native USB — by itself, after waiting two seconds
from SimHub's start so that a running configurator can claim its board first. A
port behind a USB-UART bridge (`1A86:7523`, `1A86:55D4`, `10C4:EA60`) is opened
by itself only when the plugin remembers it: the configurator has handed it back
as a Pitrig board, or it answered a check. The plugin keeps its baud rate too.

A board moved to another USB socket gets a new port name. When the plugin
remembers a bridge port, each of those is absent or silent and the configurator
holds no port, all for 30 s, it checks each unknown bridge port, one at a time: it opens it at the last remembered bridge's baud rate and asks for up to
16 s. A port that answers is remembered. One that does not is kept as foreign in
the settings and left alone until it is unplugged while SimHub runs. A busy port
is tried again after 30 s, one whose link drops at most three times. Status lists
every unknown bridge port with a Check port button, and the configurator is not
told about a port under a check.

Any other port that does not answer `@PR:INFO`, or that fails three times in a
row before an answer, is shown on the Status tab in red with a Try now button.
A failed port is tried every 30 s from then on; until then, and after a session
that had an answer, it is opened again after a second. A remembered port, or one that
answered since SimHub started, is tried again every 30 s. A `303A:4001` port
that never answered gets two more tries 30 s apart, then waits for Try now or a
new plug-in, because another maker's board can carry the same USB id. A
remembered port that stays silent for three plugin starts in a row is forgotten;
a hand-back or an answer resets that count. SimHub's own Arduino scan skips
every port the plugin feeds, the configurator has claimed or the plugin
remembers, and its log names Pitrig as the reason, so it cannot reset such a
board into the ROM download mode.

On a board that answers, the plugin reads the dashboard and modules documents —
only the modules document after a hand-back that names the fields — and sends
the fields they bind, at the catalog rates, changed values only, with every
value repeated within a second, an empty one included, since an empty value
invalidates the field on the board. After a reconnect it sends the fields of the
board's previous session at once and switches to the documents' when they
arrive, and a request the board answers `busy`, or with a reply its own log cut
in two (ADR 0025), is sent again. A board that takes no data for a moment misses
updates rather than receiving them late, and counts as lost only once a write
has waited two seconds. When SimHub closes, the last line says that no game runs, as
a board keeps every value it got; a crash or a pulled cable leaves them. A port behind a USB-UART bridge stays open when its board
restarts, so bytes that are not a reply, such as a crash report or the start log
at another baud rate, make the plugin ask `@PR:INFO` once the documents are read,
until a whole answer comes: at most once a second, and five seconds apart after a
whole answer. It never asks a drawing board on a timer, because firmware 0.6.5
walks the external heap with interrupts off for every answer
([runtime performance](runtime-performance.md#measurements)). A board that came up
in safe mode is shown so and gets no telemetry until it answers without it; it
draws nothing, so it is asked every five seconds. A question that is refused, cut
or not answered changes nothing. A restarted board shows what it stores, so when
its answer carries a new `boot`, or safe mode, the fields a hand-back named are
dropped and both documents are read. A board whose firmware is older than the
plugin's release is told so once per connection and says it on its screen
(ADR 0037), but not until ten seconds have passed without a game: a SimHub that
has just started may not have noticed the running one.
The plugin's page in SimHub has five tabs. Status draws the way
of the data from the game through the plugin to each board, with its firmware
(an amber line when that is older than `firmware/version.txt` of the plugin's
release), its values, its kilobytes a second, and the game's gear and shift
lights; a board the configurator holds is marked so. It redraws ten times a
second while SimHub is the active window, else twice. Each redraw of a tab is
laid out at once: WPF keeps an old height when the window is resized between a
change and its layout.
Settings applies a change when a handle is let go or a field is left, refuses a
number outside its limits, and saves it a second later; Board controls draws the
last press and what each button does; Car controls is described [below](#knobs);
About carries the version, the links, the licence and what the plugin costs SimHub
per update.

## Shift lights

`engine.shift_rpm`, `engine.shift_percent` (100 or more at the shift point) and
`engine.shift_progress` ([ADR 0036](adr/0036-per-car-shift-lights.md)) come from
the first source that answers:

| Game | Source |
| --- | --- |
| iRacing | `GameRawData.Telemetry.PlayerCarSL{First,Last,Shift}RPM` for the current gear, else `GameRawData.SessionData.DriverInfo.DriverCarSL…RPM` for the car |
| F1 | `GameRawData.PlayerCarTelemetryData.m_revLightsPercent` |
| RaceRoom | `GameRawData.UpshiftRps`, in radians a second |
| Any | `CarSettings_CurrentGearRedLineRPM` from SimHub's car settings, the bar starting at 85 % of it |
| Any | 97 % of the maximum RPM, SimHub's car settings first |

The raw paths are the ones SimHub publishes; check them in SimHub's property
list, with game-specific properties shown, when a game misbehaves.

## Values

A mapping's `unavailable_when` names the values a game uses to mean nothing — an
`EngineMap` of −1, a water temperature of 0 — and the plugin sends them empty, so
the board draws the widget's `unavailable_text`. A `uint32` field refuses a
negative value the same way, because the board cannot parse one. The estimated
lap time and the live delta are sent as the tracker reports them; only the sector
delta drops a live delta more than a fifth of a lap under the best, because a
replay or a switched car would otherwise produce a nonsensical sector.

SimHub hands pressures over in the unit chosen in its own settings, rounded to two decimals. A
mapping's `unit_property` names the property that carries that unit, and the plugin converts back
into the catalog unit through the `local_units` table, sending an unknown unit empty. SimHub's
rounding sets the step: 0.01 bar is about 0.15 psi, so SimHub set to psi gives the finest pressure.

While SimHub has loaded the Lovely Plugin, its TeamLINQ values and Pitrig's own are two sources, and the
order under **Data source** picks which one a field reads first; the other fills in only where the first holds
nothing, zero included for TeamLINQ ([ADR 0052](adr/0052-teamlinq-field-source.md)). The fuel figures follow
the source of the fuel per lap, and the lap estimate, the delta and its status the source of the estimate.
The laps left are always Pitrig's own, as the fuel figures count the same laps.
The lap estimate and delta, with the delta's status, the fuel left in laps and time and the tyre
temperature grades are computed from the same values. SimHub's session estimate counts only once
the session has a best lap.
The Settings tab says which source comes first; while SimHub has not loaded the Lovely Plugin it offers the download instead of the choice.

While a penalty is active, a new one drops `session.penalty.active` for 500 ms, so a page closed by a button opens again.

Damage, weather, the track's grip, electronics, energy and penalties come from
each game's own data where SimHub's generic data has nothing
([ADR 0039](adr/0039-per-game-telemetry-sources.md)): the mapping names a raw
property per game, and the plugin reads the one of `GameData.GameName` only while
the game runs, since SimHub keeps a closed game's last raw data. SimHub flattens raw arrays as
`CarDamage01`…, which its `/api/GetProperty/<name>` answers while a game runs.
ACC and AC were checked that way, AC EVO during a replay; iRacing and LMU follow
SimHub's reader structures and want a live session to confirm. AC EVO reads each
tread left to right, so a left wheel's inner edge is its right one and a right
wheel's its left one.

SimHub's generic data gives a number below zero for what a game does not report, and zero for what is
off: the plugin sends no value for the first. LMU gave that for the rain light, the flashing
headlights and the start lights.

A flag comes from SimHub's generic data and from the raw data of the games above, whichever shows it.
Seen in LMU: the yellow flag and its sector. Not seen in a running game yet: full course yellow, one
lap to green, red, debris, furled black, disqualified, black and white, and in AMS2 the double yellow,
slow car and last lap. iRacing and RaceRoom give the start lights
themselves, other games through SimHub; green is sent for five seconds only, since a game may hold it
all race, and not at all to who joins later. The cars alongside are iRacing's own value, in other
games SimHub's `SpotterCarLeft` and `SpotterCarRight`.

A field with no single property is computed in `Telemetry/Computed.cs` and the
classes in the folders beside it, named by the mapping's `computed` key: the gaps come from
SimHub's leaderboard, and so do the class position, the class position of the
player's row, and the places gained, that row's starting position less its
current one. The class position, the places gained in class, the last pit stop and
the status of the last and the best lap keep their last value once the game closes,
until a new session, because the idle screens of the bundled templates show them.
Outside a race the gaps are best-lap differences, because SimHub's race gaps mean
nothing in practice. The standings fields read the same
leaderboard, overall and within the player's class: the leader, the car one place
ahead (empty when that is the leader) and the one behind, each with its position,
surname in capitals, car and class, a class ranked by its fastest best lap once every class has one, before that by its leading car's place, and
the gap to the leader in seconds or whole laps. The optimal lap sums the
session's best sectors, in LMU without TeamLINQ the best of each from valid laps, and LMU's laps on virtual energy divide what is left by
the mean use of the last three laps clear of the pits.

The track map's outline is SimHub's own record of the track: one recorded on
this PC (`PluginsData\<game>\MapRecords`), else one SimHub downloaded
(`MapRecordsCloud`), looked for again every 20 s while there is neither. The
plugin records no outline itself. It learns the pit lane, which SimHub does not
record, from the cars that drive it and keeps it in `%APPDATA%\Pitrig\pit-lanes`;
the finish line comes from the record, and so do the sectors when it has them,
else the plugin learns them from the cars' sector changes. A car's role and class
come from SimHub's leaderboard, lapped and lapping only in a race
([ADR 0043](adr/0043-track-map.md)). A track SimHub has no record of — every AC
EVO track — shows the cars on a ring.

The position comes from SimHub's leaderboard. The distance remaining is the track
length times the part of the lap still ahead, on a rally stage the distance to the finish. A lap is invalid by F1's own flag,
in ACC by its own flag or by the player's car in ACC's broadcast data, which alone marks a lap in
a race, in iRacing from any moment off the track outside a race until the lap
count changes, and elsewhere only when SimHub's flag says so; with no flag it is
unknown. A lap stays invalid from the moment it is marked, and a finished lap is invalid when
any moment of it was, judged before the line, because ACC restarts the lap timer and clears its
flag a few frames before it counts the lap. A mark still set as a lap begins counts for that lap
in ACC, in LMU and from TeamLINQ only if it is still set five seconds in. A session runs on time by iRacing's own flag, elsewhere when time is left
and there is no lap limit, and stays so once its clock has run out; a limit of 1000 laps or more
counts as none. In LMU a yellow flag in any sector also turns the whole yellow flag on, so a board gets both in one
update. The chequered flag counts when it turns on, in a race only after the first
completed lap, and stays shown until the session changes. The player has finished on the last lap
of a race over laps, at a line crossed after the flag, or at a line where the flag turns on within
half a second, unless another car leads, has not finished and crosses the line in that half second,
which makes the flag its finish; in a timed session only at a line crossed after the clock ran out.
Without a flag the player is not taken as finished, and the laps left stay at 1. The estimated lap time is the tracker's session-best
estimate and the live delta that estimate less the personal best, both empty
without them; their colour grades a time to the millisecond against the personal
best and the fastest lap of the player's class, and the last lap's colour reads
invalid when that lap was. The sector times show this lap's finished sectors, the
running sector live and the sectors still to come from the last lap, and hold the
finished lap for six seconds after the line, graded the same way against the
session's best splits, with LMU's sectors from its own scoring. A lap timer that
starts above zero holds a time from before the lap, as ACC's does between the
green flag and the line at a rolling start: the running sector shows it as the
game sends it, and the laps left measure that lap by the place on it. The last lap's delta to
the personal best is, on a lap that set it, its gain over the previous best. The plugin works
out the fuel to finish, the fuel to add with the fuel margin on top and at most
what the tank still takes, and the pit call: the fuel left at the line, less the
margin, covers neither another lap nor the rest of the race. The fuel level,
consumption and fuel laps show three significant figures. Brake bias adds
iRacing's fine adjustment, the engine map is the game's own number, the hybrid
modes read as names, DRS in iRacing comes from its own status, and the session
type is SimHub's name in capitals without the game's initials. Damage zones read
as SimHub reports them, units rather than percent in ACC, and the repair time is
iRacing's own. ACC reports no repair time, so the plugin estimates one at 0.284 s
a damage unit, per zone and for the whole bodywork, which ACC's fifth zone sums;
the factor is a community figure still to be checked against the pit menu. The hit
counter grows whenever the zones, SimHub's damage maximum or iRacing's repair time
rise by half a unit or more, counts rises less than a second apart as one hit, and
starts again at 0 each session, so only its changes mean anything.
Brake pad and disc life are ACC's and AC EVO's thickness against new parts, 29 mm
and 32 mm, so 0 % is worn through; neither game reports a worn limit, AC EVO
reports metres, and both read 0 until the car is live.
The plugin's tyre,
pressure and brake averages take a sample every three seconds outside the pits, leave out a reading of 0,
keep as many as the chosen laps hold at the best lap over three seconds, and start
again each session; without TeamLINQ, LMU's whole-tyre temperature is the inner layer's mean.
The surface temperature is the mean of the tread's three surface readings in LMU, AC and AC EVO;
ACC reports none, and iRacing's three are carcass readings taken in the pits.
The working tyre temperature is the middle of the tread, else that tyre temperature,
which in ACC is the core: ACC reports no inner, middle or outer temperature and no
tyre wear. Tyre pressure, tyre wear, brake temperature and the fuel level and
percentage read as missing while the game reports 0, which it does at a session
start.
The laps left count the lap in progress: in a race over laps the lap limit less the laps done,
iRacing's own count there. In a race, once another car has led for a second and has done two
laps, its finish is the lap limit or, in a timed race, its laps at its last line plus the laps its
best lap needs for the time then left — the faster of SimHub's best lap and its own lap timed
between two of its lines. The player's finish is the next line after it, the smaller of two counts
and never below the lap in progress: the leader's finish less the whole laps between the two cars,
and the laps the player's best lap allows until then, which leave out the laps the leader will
still gain. Both are taken at each of the player's lines, the second also when the leader's finish
or a best lap changes; in the player's first two laps, and while the player's best lap is more than 5 % slower than the
all-time best, the all-time best counts instead;
without one, the first two laps use the first count alone. It can read one
lap low when the player crosses the line close to the leader's finish. Otherwise the laps of a
timed session come from the time left and the best lap, else the last
clean lap — clear of the pit lane, valid and timed from its start — else the all-time best, with
one lap more in a race unless the player leads, as the leader can cross the line up to a lap after
the clock. In a race's first two laps the all-time best comes first, as the start makes the first
lap slow. The laps left are 1 once the leader has crossed the line after the clock or the flag
shows, and 0 once the player has finished; a session with neither a time nor a lap limit has none,
and so does a timed race before its start while the lap timer already runs, as in ACC's wait in the
pits, and always in Assetto Corsa, whose clock then still holds the wait before the race. Before
the start the car's place counts back from the start line. The fuel figures cover the reserve laps
and the distance to the player's finish — the laps left less the part of the current lap driven, by
the lap timer once it runs from the line, else by the place on the lap — and are 0 once the player
has finished, when the pit call is also off; an iRacing race over laps takes iRacing's count as it
is. That distance and the leader's place hold a jump of more than a quarter lap for one second of
game time, so the place, the timer and the count moving a few frames apart at the line do not move
them. When the time left rises more than 5 s beyond the game time, or falls more than 5 s faster
than real time, as in a replay seek, the leader tracking starts afresh, and a clock that has run
out takes the moment it ran out from the time left. Fuel laps are the fuel over the fuel per lap,
whichever source gives it, and fuel time those laps times the last clean lap, else the session's
best lap; both are empty while the fuel per lap is under 0.1 l (0.03 US gal), and SimHub's own
`Fuel_RemainingLaps` and `Fuel_RemainingTime` show only while no source has a fuel per lap. In a
race the fuel figures stay empty until the player's first lap is done, as the fuel per lap from
SimHub and from TeamLINQ alike is far off right after the start. The Settings tab's fuel margin and
averages start from the defaults the mapping's `parameters` name.

## Own fields

The `own_fields` of a board's modules document
([ADR 0055](adr/0055-own-fields-from-simhub.md)) are read with its wiring and stream
under their own ids, each at its rate and only while a board or the configurator asks
for it; boards with the same definition share one reading. A property comes from
SimHub by its name, a formula from the engine of SimHub's dashboards, whose methods the
plugin looks up when the first formula is read. A time is milliseconds in a number and
`hh:mm:ss.fff` in a text. A value that does not fit the type leaves the field empty.
SimHub keeps the last values under `DataCorePlugin.GameData` and `GameRawData` after a
game closes, so a property there is empty while no game runs; a formula over one gives
what SimHub gives. SimHub's engine sets a formula no time limit, so the formulas have a
thread of their own, and each rests ten times as long as it took. One that runs for
three seconds is stopped with the thread, reported as `slow` and tried again after a
minute, then after two, four and so on up to an hour; what formulas keep in `root`
starts again then.

## Buttons

The plugin adds `Button1` to `Button16` and `SwitchPosition1` to
`SwitchPosition12` to SimHub's actions — `PitrigPlugin.Button1` and so on under
**Controls and events** — and watches every input SimHub reports. The modules
document's `inputs` names the inputs behind each logical button and switch
position ([ADR 0038](adr/0038-pc-buttons-drive-the-board.md)); the plugin keeps
it, and the actions of `dashboard.controls`, from the last read of each board.
Each board hears only the inputs its own wiring names; a board with no wiring,
not even a key of its own (`board:…`), hears every board's. A bit of
`input.buttons` is set, for that board, while a named input or an action is
held, and a press shorter than 60 ms still lasts 60 ms on the board. SimHub fires an action
from an event or its web API without a release, so an action counts as held
only while some input is down, and as a tap otherwise. `input.switch` keeps the
last position pressed. A dashboard with `controls` is sent both, and
`session.time_elapsed`. The Board controls tab shows the last press with what it
does, then each button's actions by board and the rotary switch.
While the configurator holds a board it also tells the plugin the button names
and the actions in the user's language; without them the plugin keeps what it
read from the board. Only these words arrive, in any of the six languages, so
the picture of an action is chosen by them: a bare block name is its next page.

## Knobs

The Car controls tab makes a car take the exact position of a wheel knob where the game
only knows "more" and "less" ([ADR 0054](adr/0054-knobs-with-exact-positions.md)).
A knob is learned by turning it through its positions, and what it changes is
chosen for each game. The first position of a scale stands for 1 and can be moved;
brake bias moves by 0.5 % a position, and in each car the first turn keeps the
present value and starts the scale there. The two keys come from the game's own
settings in LMU and Assetto Corsa, where a button also writes free ones, or are
chosen on the tab, which says when those settings do not have them. Until a knob
works in the chosen game the tab shows the next step; the proof is a value the car
reached by the plugin's key presses, kept for each game. A control that is wired to
a board and is a knob too is named on both tabs. In Assetto Corsa only Custom
Shaders Patch reports TC and ABS. The knobs, their scales, the learned key times
and that proof are in SimHub's `PitrigPlugin.Knobs.json`.

## The configurator link

UDP on the ports of `profile.link` in `telemetry/simhub_generic_mappings.json`:
the configurator listens on 45455, the plugin on 45456 (if another program holds
it, the plugin tries again every 5 s and the Status tab says so). Every datagram
starts with the same seven bytes:

| Offset | Size | Field |
| --- | --- | --- |
| 0 | 2 | `PT` |
| 2 | 1 | protocol version, `2` |
| 3 | 4 | sequence number, unsigned little-endian |

The configurator sends a request once a second and whenever it changes: lines
of `key=value`.

| Key | Meaning |
| --- | --- |
| `seq` | the request's own number, echoed by the plugin's `ack` |
| `fields` | wire ids to stream, comma-separated, or `*` |
| `hold` | a port the configurator holds or is opening; one line each |
| `release` | `<port>@<baud>:<wire ids>`, a board handed back, repeated for three seconds |
| `inputs` | `1` while the configurator wants every input change reported |
| `wiring` | `1` when the `button` and `position` lines are the wiring of the ports it holds |
| `button` | `<n>:<SimHub input>`, an input of logical button n; one line each |
| `position` | `<n>:<SimHub input>`, the input of switch position n |
| `described` | `1` when `name`, `does` and `turns` follow the wiring |
| `name` | `<n>:<text>`, the name of logical button n |
| `does` | `<n>:<text>`, one action of button n; one line each |
| `turns` | the name of the block the switch turns |
| `profiles` | the LED profile for everything the `profile` lines leave out, `0` for a board without profiles; follows the wiring |
| `profile` | `<n>:<game><TAB><car>`, the LED profile of a game or, with a car, of that car in it; one line each |
| `own` | empty from a configurator that knows own fields, then the JSON of one definition a line, without its name |
| `find` | words to look for in the names of SimHub's properties |

`hold`, `release`, `inputs`, `wiring` and the lines that follow the wiring count
only from `127.0.0.1`, and so does a formula in `own`. While the
configurator on this machine holds a port, a request from any other machine is
ignored. A port
missing from the latest request is free again, and so is every port after three
seconds of silence. A held port uses the request's wiring in place of the one
its board stores until it is handed back and read again.

The plugin answers with telemetry — at most 1200 bytes of whole `<id>;<value>`
lines, which the configurator forwards byte for byte — and once a second, or as
soon as a port is let go, with a status datagram: the line `@PT:STATUS`, then
`version`, `ack`, `boards` (`<port>@<baud>:<board>` each), `released`, `busy`,
`own=1` for a plugin that knows own fields, `playing`, and
`game`, `car` and `car_name`, empty while no game runs.
A request with `own` also gets `@PT:OWN`, a line `<id>=<problem>` for each
definition: nothing when the field is well, `missing`, `refused`, `engine`, `failed`,
`slow`, `type:<value>` or `formula:<message>`. While it has `find` it gets `@PT:FOUND`:
`query`, `total` and up to 60 lines
`row=<place><TAB><name><TAB><type letter><TAB><value>`. Both may take several datagrams.
While `inputs` is asked for, each input change sends `@PT:INPUT`, then
`input=<SimHub input>` or `action=<button>` with `down=1` or `0` (neither for a
switch action), `actions` and `buttons` as bitmasks, `switch`, and a
`pressed=<input>` line for each input still down. A receiver that reads a
version it does not know drops the datagram.

## Building

The project targets .NET Framework 4.8 and references `GameReaderCommon.dll`,
`SimHub.Plugins.dll`, `SimHub.Logging.dll`, `SerialDash.dll` and `log4net.dll`
from a SimHub installation:

```powershell
cd simhub\plugin\Pitrig.SimHub
dotnet build -c Release -p:SimHubPath="C:\Program Files (x86)\SimHub"
```

CI builds it against SimHub 9.13.2, pinned by digest, with the configurator's
version. `TelemetryCatalog.g.cs` is generated with the rest of the catalog and is
never edited by hand:

```bash
python3 -m tools.codegen.telemetry_catalog
```

It carries every field's wire id, SimHub property, conversion, format and rate,
from `telemetry/simhub_generic_mappings.json`.

A Debug build, `dotnet build` without `-c Release`, is the development build: it
writes `Logs\Pitrig-trace.log` in the SimHub folder — each board's sessions,
requests and states, and every pause over half a second, whether SimHub sent no
update or a board took no data — and adds a Diagnostics tab to the plugin's page.
The Release build that CI and the installer use carries none of it
([ADR 0028](adr/0028-debug-build-and-debug-application-boundary.md)).
