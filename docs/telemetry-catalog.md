# Telemetry catalog

This file is generated from `telemetry/telemetry_catalog.json`. It documents the bounded, protocol-neutral fields accepted by Pitrig. It does not define game-specific source mappings, or the fields an author makes from SimHub's properties and formulas ([ADR 0055](adr/0055-own-fields-from-simhub.md)).

Catalog version: 1. Fields: 337. Static limit: 350.

Games lists which of the games the SimHub plugin reads per game send a field; `any` is every game SimHub reports it for.

An id of two characters that starts with one of these letters belongs to a field an author made, never to the catalog ([ADR 0055](adr/0055-own-fields-from-simhub.md)): `n` `float32`, `i` `int32`, `b` `boolean`, `t` `text`.

## Speed and controls

| Canonical name | ID | Type | Unit | Rate | Availability | Games | Meaning |
|---|---:|---|---|---|---|---|---|
| `vehicle.speed` | `S` | `float32` | `kilometer_per_hour` | `fast` | `common` | any | Vehicle speed in km/h. |
| `vehicle.throttle` | `00` | `float32` | `percent` | `fast` | `common` | any | Throttle pedal position. |
| `vehicle.brake` | `01` | `float32` | `percent` | `fast` | `common` | any | Brake pedal position. |
| `vehicle.clutch` | `02` | `float32` | `percent` | `fast` | `common` | any | Clutch pedal position. |
| `vehicle.launch_state` | `Lm` | `uint32` | `code` | `changes` | `computed` | any | 1 while the player waits for a race start: a race before the first lap is done, out of the pit lane, with the engine running and a forward gear or neutral, at or below 10 km/h with the clutch over half way; else 0. |
| `vehicle.handbrake` | `03` | `float32` | `percent` | `fast` | `optional` | any | Handbrake position. |
| `vehicle.steering` | `04` | `float32` | `normalized` | `fast` | `game_specific` | ACC, AC, LMU | Normalized steering position. |
| `vehicle.steering_angle` | `05` | `float32` | `degree` | `fast` | `game_specific` | iRacing | Steering wheel angle. |
| `vehicle.brake_bias` | `BB` | `float32` | `percent` | `normal` | `optional` | ACC, AC, AC EVO, iRacing, LMU | Front brake bias in percent. |
## Engine

| Canonical name | ID | Type | Unit | Rate | Availability | Games | Meaning |
|---|---:|---|---|---|---|---|---|
| `engine.rpm` | `R` | `float32` | `rpm` | `fast` | `common` | any | Engine speed. |
| `engine.max_rpm` | `06` | `float32` | `rpm` | `changes` | `common` | any | Maximum engine speed. |
| `engine.shift_rpm` | `07` | `float32` | `rpm` | `changes` | `optional` | any | Recommended shift engine speed. |
| `engine.rpm_percent` | `08` | `float32` | `percent` | `fast` | `computed` | any | Engine speed as a percentage of maximum RPM. |
| `engine.shift_percent` | `5y` | `float32` | `percent` | `fast` | `computed` | any | Engine speed as a percentage of the current gear's shift point. |
| `engine.shift_progress` | `SP` | `float32` | `percent` | `fast` | `computed` | any | How far the current gear has gone from the car's first shift light to its full shift-light bar. |
| `engine.running` | `09` | `boolean` | `boolean` | `normal` | `optional` | ACC, AC, AC EVO, LMU | Whether the engine is running. |
| `engine.ignition` | `0a` | `boolean` | `boolean` | `normal` | `optional` | ACC, AC, LMU | Whether ignition is enabled. |
| `engine.starter` | `0b` | `boolean` | `boolean` | `normal` | `game_specific` | any | Whether the starter is active. |
| `engine.water_temperature` | `0c` | `float32` | `celsius` | `slow` | `optional` | any | Engine coolant temperature. |
| `engine.oil_temperature` | `0d` | `float32` | `celsius` | `slow` | `optional` | any | Engine oil temperature. |
| `engine.oil_pressure` | `0e` | `float32` | `kilopascal` | `slow` | `optional` | any | Engine oil pressure. |
| `engine.turbo_pressure` | `0f` | `float32` | `kilopascal` | `fast` | `computed` | any | Turbocharger boost pressure. |
| `engine.turbo_level` | `0g` | `float32` | `percent` | `fast` | `optional` | any | Normalized turbocharger boost level. |
| `engine.torque` | `0h` | `float32` | `newton_meter` | `fast` | `game_specific` | any | Current engine torque. |
| `engine.map` | `0j` | `text` | `source` | `changes` | `optional` | ACC, LMU | Selected engine map as the game numbers it, empty when the game reports none. |
## Transmission

| Canonical name | ID | Type | Unit | Rate | Availability | Games | Meaning |
|---|---:|---|---|---|---|---|---|
| `transmission.gear_number` | `0l` | `int32` | `count` | `fast` | `common` | any | Current numeric gear. |
## Laps and sectors

| Canonical name | ID | Type | Unit | Rate | Availability | Games | Meaning |
|---|---:|---|---|---|---|---|---|
| `session.lap.current` | `0o` | `uint32` | `count` | `normal` | `common` | any | Current lap number. |
| `session.lap.total` | `0p` | `uint32` | `count` | `changes` | `common` | any | Total scheduled laps. |
| `session.lap.completed` | `0q` | `uint32` | `count` | `normal` | `common` | any | Completed lap count. |
| `session.lap.current_time` | `L` | `uint32` | `millisecond` | `normal` | `common` | any | Elapsed time on the current lap. |
| `session.lap.last_time` | `0r` | `uint32` | `millisecond` | `changes` | `common` | any | Previous lap time. |
| `session.lap.best_time` | `B` | `uint32` | `millisecond` | `changes` | `common` | any | Personal best lap time. |
| `session.lap.session_best_time` | `0s` | `uint32` | `millisecond` | `changes` | `computed` | any | Fastest lap of the session in the player's class. |
| `session.lap.all_time_best_time` | `60` | `uint32` | `millisecond` | `changes` | `optional` | any | All-time personal best lap SimHub has recorded for this car and track. |
| `session.lap.estimated_time` | `P` | `uint32` | `millisecond` | `normal` | `computed` | any | Estimated current lap time from SimHub's session-best tracker, empty while it has none. |
| `session.lap.delta_best` | `0t` | `int32` | `millisecond` | `normal` | `computed` | any | Signed delta of the estimated lap to the personal best lap, empty without either. |
| `session.lap.delta_session_best` | `0u` | `int32` | `millisecond` | `normal` | `computed` | any | Signed estimated delta of the current lap to the fastest lap of the session in the player's class. |
| `session.lap.delta_all_time_best` | `61` | `int32` | `millisecond` | `normal` | `computed` | any | Signed live delta to the all-time personal best lap, empty without one. |
| `session.lap.optimal_time` | `OL` | `uint32` | `millisecond` | `changes` | `computed` | any | Sum of the player's best sectors in this session, empty until every sector has one. |
| `session.lap.last_delta_best` | `LD` | `int32` | `millisecond` | `changes` | `computed` | any | Signed delta of the last lap to the personal best; when the last lap set it, its gain over the previous best, empty without one. |
| `session.lap.delta_status` | `62` | `uint32` | `status` | `normal` | `computed` | any | The current lap's estimate to the millisecond against the personal best and the fastest lap in the player's class: 0 none, 1 slower than the personal best, 2 at or under it, 3 at or under the fastest lap, 4 invalid lap; empty with nothing to compare. |
| `session.lap.last_status` | `63` | `uint32` | `status` | `changes` | `computed` | any | The last lap against the personal best and the fastest lap in the player's class, coded like session.lap.delta_status, 4 when it was invalid. |
| `session.lap.best_status` | `Bs` | `uint32` | `status` | `changes` | `computed` | any | The personal best lap against the fastest lap in the player's class, coded like session.lap.delta_status: 2 a personal best only, 3 the fastest lap; empty without a best lap. |
| `session.lap.estimate_basis` | `Eb` | `uint32` | `code` | `changes` | `computed` | any | What session.lap.estimate_display shows: 0 the running lap, 1 an estimate from the session best, 2 an estimate from the all-time best. |
| `session.lap.estimate_display` | `Ed` | `uint32` | `millisecond` | `normal` | `computed` | any | The lap time to show as the estimate: the session-best estimate, else the all-time best plus the live delta to it, else the running lap time. |
| `session.lap.valid` | `0w` | `boolean` | `boolean` | `normal` | `optional` | any | The opposite of session.lap.invalid, empty when that is. |
| `session.sector.current` | `0x` | `uint32` | `count` | `normal` | `common` | any | Current sector number. |
| `session.sector.current_time` | `0y` | `uint32` | `millisecond` | `normal` | `computed` | any | Elapsed time in the current sector. |
| `session.sector.1_time` | `0z` | `uint32` | `millisecond` | `changes` | `optional` | any | Sector one: this lap's once done, running while in it, else the last lap's; the finished lap's for five seconds after the line. |
| `session.sector.2_time` | `10` | `uint32` | `millisecond` | `changes` | `optional` | any | Sector two: this lap's once done, running while in it, else the last lap's; the finished lap's for five seconds after the line. |
| `session.sector.3_time` | `11` | `uint32` | `millisecond` | `changes` | `optional` | any | Sector three: this lap's once done, running while in it, else the last lap's; the finished lap's for five seconds after the line. |
| `session.sector.1_best` | `12` | `uint32` | `millisecond` | `changes` | `computed` | any | Best sector one time. |
| `session.sector.2_best` | `13` | `uint32` | `millisecond` | `changes` | `computed` | any | Best sector two time. |
| `session.sector.3_best` | `14` | `uint32` | `millisecond` | `changes` | `computed` | any | Best sector three time. |
| `session.sector.1_status` | `64` | `uint32` | `status` | `normal` | `computed` | any | Sector one against the personal best sector and the session's best split, coded like session.lap.delta_status; 0 while it is running or shows the last lap's time, and the finished lap's for five seconds after the line. |
| `session.sector.2_status` | `65` | `uint32` | `status` | `normal` | `computed` | any | Sector two against the personal best sector and the session's best split, coded like session.lap.delta_status; 0 while it is running or shows the last lap's time, and the finished lap's for five seconds after the line. |
| `session.sector.3_status` | `66` | `uint32` | `status` | `changes` | `computed` | any | Sector three against the personal best sector and the session's best split, coded like session.lap.delta_status; 0 while it is running or shows the last lap's time, and the finished lap's for five seconds after the line. |
| `session.sector.delta` | `15` | `int32` | `millisecond` | `normal` | `computed` | any | Signed time gained or lost so far in the current sector against the best lap. |
| `track.position` | `16` | `float32` | `normalized` | `fast` | `common` | any | Vehicle position around the lap, from 0 to 1. |
| `track.distance_remaining` | `TD` | `uint32` | `meter` | `normal` | `computed` | any | Distance from the car to the end of the lap, so to the finish on a rally stage. |
## Session and position

| Canonical name | ID | Type | Unit | Rate | Availability | Games | Meaning |
|---|---:|---|---|---|---|---|---|
| `session.type` | `17` | `text` | `source` | `changes` | `common` | any | SimHub's session type in capitals with underscores as spaces and a first word of the game's initials, such as AC_, dropped: RACE or TIME ATTACK; empty when the game names none. |
| `session.position` | `1a` | `uint32` | `count` | `normal` | `common` | any | Position in SimHub's leaderboard. |
| `session.class_position` | `1b` | `uint32` | `count` | `normal` | `computed` | any | Class position of the player's row in SimHub's leaderboard: one more than the cars of the same class above it. |
| `session.participants` | `1c` | `uint32` | `count` | `changes` | `common` | any | Participant count. |
| `session.class_participants` | `1d` | `uint32` | `count` | `changes` | `optional` | any | Participant count within the vehicle class. |
| `session.time_elapsed` | `1e` | `uint32` | `millisecond` | `normal` | `common` | any | Elapsed session time. |
| `session.time_remaining` | `1f` | `uint32` | `millisecond` | `normal` | `common` | any | Remaining session time. |
| `session.laps_remaining` | `1g` | `uint32` | `count` | `normal` | `computed` | any | Laps left, the one in progress included: in a race over laps the lap limit less the laps done (iRacing's own count), in a timed session the laps to the player's finish; while another car leads a race with two laps done, less the laps it has gained and will still gain on the player, by both cars' best laps; else in a timed session from the time left and the best lap (else the last lap clear of the pit lane, else the all-time best), one lap more in a race unless the player leads; 1 once the leader has finished or the chequered flag shows, 0 once the player has finished; empty with neither a time nor a lap limit, and before a timed race starts while the lap timer already runs. |
| `session.is_timed` | `1h` | `boolean` | `boolean` | `changes` | `computed` | any | Whether the session runs on time: iRacing's own time-limit flag, elsewhere false with a lap limit, and true with time left or in practice or qualifying without one; empty otherwise. |
| `session.finished` | `1i` | `boolean` | `boolean` | `changes` | `game_specific` | LMU | Whether the player has finished. |
| `session.checkered` | `1j` | `boolean` | `boolean` | `changes` | `computed` | any | Whether the checkered flag has turned on in this session, in a race only after the first completed lap; it stays on until the session changes. |
| `session.starting_grid_position` | `1k` | `uint32` | `count` | `changes` | `computed` | any | Starting grid position. |
| `session.positions_gained` | `PG` | `int32` | `count` | `changes` | `computed` | any | Places gained since the start: the starting grid position less the current one, negative for places lost, empty while either is unknown. |
| `session.class_positions_gained` | `Cg` | `int32` | `count` | `changes` | `computed` | any | Places gained in the player's class since the start: the class starting position less the current one, negative for places lost, empty while either is unknown. |
| `session.incidents` | `In` | `uint32` | `count` | `changes` | `game_specific` | iRacing | The player's incident points (iRacing). |
| `session.incident_limit` | `Il` | `uint32` | `count` | `changes` | `game_specific` | iRacing | Incident points that end the session, empty when unlimited (iRacing). |
| `session.gap_ahead` | `1l` | `float32` | `second` | `normal` | `computed` | any | Gap to the car ahead in seconds, empty while there is none. |
| `session.gap_behind` | `1m` | `float32` | `second` | `normal` | `computed` | any | Gap to the car behind in seconds, empty while there is none. |
| `session.gap_leader` | `1n` | `float32` | `second` | `normal` | `computed` | any | Gap to the overall leader in seconds, empty while there is none. |
| `session.standings.leader.name` | `QA` | `text` | `source` | `changes` | `computed` | any | Overall leader's driver surname in capitals, for a standings list. Derived from `session.standings.leader_row`, column 0; never sent. |
| `session.standings.leader.car` | `QB` | `text` | `source` | `changes` | `computed` | any | Overall leader's car as the game names it. Derived from `session.standings.leader_row`, column 1; never sent. |
| `session.standings.leader.class` | `QC` | `text` | `source` | `changes` | `computed` | any | Overall leader's class, at most four characters such as HYP, LMP2 or GT3. Derived from `session.standings.leader_row`, column 2; never sent. |
| `session.standings.leader.class_index` | `QD` | `uint32` | `count` | `changes` | `computed` | any | Overall leader's class, 1 to 4: classes ranked by best lap once every class has one, until then by the place of each class's leading car. Derived from `session.standings.leader_row`, column 3; never sent. |
| `session.standings.leader.last_lap` | `QE` | `uint32` | `millisecond` | `changes` | `computed` | any | Overall leader's last lap time. Derived from `session.standings.leader_row`, column 4; never sent. |
| `session.standings.ahead.position` | `QF` | `uint32` | `count` | `changes` | `computed` | any | Overall position of the car one place ahead of the player; empty when the player leads or runs second. Derived from `session.standings.ahead_row`, column 0; never sent. |
| `session.standings.ahead.name` | `QG` | `text` | `source` | `changes` | `computed` | any | Driver surname of the car one place ahead, in capitals. Derived from `session.standings.ahead_row`, column 1; never sent. |
| `session.standings.ahead.car` | `QH` | `text` | `source` | `changes` | `computed` | any | Car one place ahead, as the game names it. Derived from `session.standings.ahead_row`, column 2; never sent. |
| `session.standings.ahead.class` | `QI` | `text` | `source` | `changes` | `computed` | any | Class of the car one place ahead, at most four characters. Derived from `session.standings.ahead_row`, column 3; never sent. |
| `session.standings.ahead.class_index` | `QJ` | `uint32` | `count` | `changes` | `computed` | any | Class of the car one place ahead, 1 to 4: classes ranked by best lap once every class has one, until then by the place of each class's leading car. Derived from `session.standings.ahead_row`, column 4; never sent. |
| `session.standings.ahead.gap` | `QK` | `text` | `source` | `normal` | `computed` | any | Gap of the car one place ahead to the leader, written +12.408 in seconds, or +1 LAP and +2 LAPS once lapped; in other sessions the best-lap difference. Derived from `session.standings.ahead_row`, column 5; never sent. |
| `session.standings.player.class` | `QL` | `text` | `source` | `changes` | `computed` | any | The player's class, at most four characters. Derived from `session.standings.player_row`, column 0; never sent. |
| `session.standings.player.class_index` | `QM` | `uint32` | `count` | `changes` | `computed` | any | The player's class, 1 to 4: classes ranked by best lap once every class has one, until then by the place of each class's leading car. Derived from `session.standings.player_row`, column 1; never sent. |
| `session.standings.player.car` | `QN` | `text` | `source` | `changes` | `computed` | any | The player's car as the game names it. Derived from `session.standings.player_row`, column 2; never sent. |
| `session.standings.player.gap` | `QO` | `text` | `source` | `normal` | `computed` | any | The player's gap to the overall leader, written +12.408 in seconds, or +1 LAP and +2 LAPS once lapped; in other sessions the best-lap difference; empty while the player leads. Derived from `session.standings.player_row`, column 3; never sent. |
| `session.standings.behind.position` | `QP` | `uint32` | `count` | `changes` | `computed` | any | Overall position of the car one place behind the player. Derived from `session.standings.behind_row`, column 0; never sent. |
| `session.standings.behind.name` | `QQ` | `text` | `source` | `changes` | `computed` | any | Driver surname of the car one place behind, in capitals. Derived from `session.standings.behind_row`, column 1; never sent. |
| `session.standings.behind.car` | `QR` | `text` | `source` | `changes` | `computed` | any | Car one place behind, as the game names it. Derived from `session.standings.behind_row`, column 2; never sent. |
| `session.standings.behind.class` | `QS` | `text` | `source` | `changes` | `computed` | any | Class of the car one place behind, at most four characters. Derived from `session.standings.behind_row`, column 3; never sent. |
| `session.standings.behind.class_index` | `QT` | `uint32` | `count` | `changes` | `computed` | any | Class of the car one place behind, 1 to 4: classes ranked by best lap once every class has one, until then by the place of each class's leading car. Derived from `session.standings.behind_row`, column 4; never sent. |
| `session.standings.behind.gap` | `QU` | `text` | `source` | `normal` | `computed` | any | Gap of the car one place behind to the leader, written +12.408 in seconds, or +1 LAP and +2 LAPS once lapped; in other sessions the best-lap difference. Derived from `session.standings.behind_row`, column 5; never sent. |
| `session.class_standings.leader.name` | `KA` | `text` | `source` | `changes` | `computed` | any | Driver surname of the leader of the player's class, in capitals. Derived from `session.class_standings.leader_row`, column 0; never sent. |
| `session.class_standings.leader.car` | `KB` | `text` | `source` | `changes` | `computed` | any | Car of the leader of the player's class. Derived from `session.class_standings.leader_row`, column 1; never sent. |
| `session.class_standings.leader.last_lap` | `KC` | `uint32` | `millisecond` | `changes` | `computed` | any | Last lap time of the leader of the player's class. Derived from `session.class_standings.leader_row`, column 2; never sent. |
| `session.class_standings.ahead.position` | `KD` | `uint32` | `count` | `changes` | `computed` | any | Class position of the car one class place ahead; empty when the player leads the class or runs second in it. Derived from `session.class_standings.ahead_row`, column 0; never sent. |
| `session.class_standings.ahead.name` | `KE` | `text` | `source` | `changes` | `computed` | any | Driver surname of the car one class place ahead, in capitals. Derived from `session.class_standings.ahead_row`, column 1; never sent. |
| `session.class_standings.ahead.car` | `KF` | `text` | `source` | `changes` | `computed` | any | Car one class place ahead. Derived from `session.class_standings.ahead_row`, column 2; never sent. |
| `session.class_standings.ahead.gap` | `KG` | `text` | `source` | `normal` | `computed` | any | Gap of the car one class place ahead to the class leader, written +12.408 in seconds, or +1 LAP and +2 LAPS once lapped; in other sessions the best-lap difference. Derived from `session.class_standings.ahead_row`, column 3; never sent. |
| `session.class_standings.ahead.interval` | `KH` | `text` | `source` | `normal` | `computed` | any | Gap in seconds between the player and the car one class place ahead: on track in a race, between best laps in other sessions. Derived from `session.class_standings.ahead_row`, column 4; never sent. |
| `session.class_standings.player.gap` | `KI` | `text` | `source` | `normal` | `computed` | any | The player's gap to the class leader, written +12.408 in seconds, or +1 LAP and +2 LAPS once lapped; in other sessions the best-lap difference; empty while the player leads the class. Derived from `session.class_standings.player_row`, column 0; never sent. |
| `session.class_standings.behind.position` | `KJ` | `uint32` | `count` | `changes` | `computed` | any | Class position of the car one class place behind the player. Derived from `session.class_standings.behind_row`, column 0; never sent. |
| `session.class_standings.behind.name` | `KK` | `text` | `source` | `changes` | `computed` | any | Driver surname of the car one class place behind, in capitals. Derived from `session.class_standings.behind_row`, column 1; never sent. |
| `session.class_standings.behind.car` | `KL` | `text` | `source` | `changes` | `computed` | any | Car one class place behind. Derived from `session.class_standings.behind_row`, column 2; never sent. |
| `session.class_standings.behind.gap` | `KM` | `text` | `source` | `normal` | `computed` | any | Gap of the car one class place behind to the class leader, written +12.408 in seconds, or +1 LAP and +2 LAPS once lapped; in other sessions the best-lap difference. Derived from `session.class_standings.behind_row`, column 3; never sent. |
| `session.class_standings.behind.interval` | `KN` | `text` | `source` | `normal` | `computed` | any | Gap in seconds between the player and the car one class place behind: on track in a race, between best laps in other sessions. Derived from `session.class_standings.behind_row`, column 4; never sent. |
## Fuel and energy

| Canonical name | ID | Type | Unit | Rate | Availability | Games | Meaning |
|---|---:|---|---|---|---|---|---|
| `vehicle.fuel.level` | `F` | `float32` | `liter` | `slow` | `common` | any | Fuel in the tank in litres. |
| `vehicle.fuel.percent` | `1o` | `float32` | `percent` | `slow` | `computed` | any | Fuel tank level percentage, empty while the game reports none. |
| `vehicle.fuel.capacity` | `1p` | `float32` | `liter` | `changes` | `optional` | any | Fuel tank capacity. |
| `vehicle.fuel.average_consumption` | `FC` | `float32` | `liter` | `slow` | `computed` | any | Average fuel used per lap in litres. |
| `vehicle.fuel.current_consumption` | `1q` | `float32` | `liter` | `slow` | `computed` | any | Fuel used on the current lap. |
| `vehicle.fuel.laps_remaining` | `FL` | `float32` | `count` | `slow` | `computed` | any | Laps the fuel in the tank lasts at the average consumption. |
| `vehicle.fuel.time_remaining` | `1r` | `uint32` | `millisecond` | `slow` | `computed` | any | Driving time left on the fuel, as SimHub's fuel calculator gives it. |
| `vehicle.fuel.required_to_finish` | `1s` | `float32` | `liter` | `slow` | `computed` | any | Fuel to finish: the fuel per lap times the sum of the reserve laps and the distance to the player's finish in laps, that is the laps left less the part of the current lap already driven (in an iRacing race over laps, iRacing's own laps-left count as it is); 0 once the player has finished. |
| `vehicle.fuel.to_add` | `1t` | `float32` | `liter` | `slow` | `computed` | any | Fuel to add: what finishing needs plus the fuel margin minus the fuel aboard, at most what the tank still takes, 0 when nothing is needed. |
| `vehicle.fuel.at_finish` | `67` | `float32` | `liter` | `slow` | `computed` | any | Fuel left over at the finish, 0 when it will not last. |
| `vehicle.fuel.pit_now` | `68` | `boolean` | `boolean` | `normal` | `computed` | any | Whether to pit at the end of this lap: the fuel left at the line, less the fuel margin, does not cover one more lap plus the reserve laps; false before the first completed lap, in the pit lane or when the fuel already covers the rest of the race, empty without a fuel-per-lap figure. |
| `vehicle.fuel.average_held` | `Fh` | `boolean` | `boolean` | `slow` | `computed` | any | Whether the fuel average is a held value: the Lovely Plugin keeps the last good one while the game sends none, as in the garage. Always false without TeamLINQ. |
| `vehicle.fuel.last_lap_consumption` | `1u` | `float32` | `liter` | `changes` | `computed` | any | Fuel used on the previous lap. |
| `vehicle.energy.level` | `1v` | `float32` | `source` | `normal` | `optional` | AC | Remaining electrical energy. |
| `vehicle.energy.percent` | `1w` | `float32` | `percent` | `normal` | `optional` | AC, iRacing, LMU | Battery charge as a whole percentage, empty for a car without hybrid energy. |
| `vehicle.energy.virtual` | `VE` | `float32` | `percent` | `slow` | `game_specific` | LMU | Virtual energy left, as LMU reports it for the stint. |
| `vehicle.energy.deployment_mode` | `1x` | `text` | `source` | `changes` | `game_specific` | AC, iRacing | Hybrid deployment mode: its name where the game documents one, otherwise MODE and the number; empty for a car without hybrid energy. |
| `vehicle.energy.deployment_index` | `EI` | `uint32` | `position` | `changes` | `game_specific` | AC, iRacing | Hybrid deployment mode as the game numbers it, so a page can open when it changes; empty for a car without hybrid energy. |
| `vehicle.energy.recovery_mode` | `1y` | `text` | `source` | `changes` | `game_specific` | AC | Energy recovery level as the game reports it. |
| `vehicle.energy.laps_remaining` | `1z` | `float32` | `count` | `slow` | `game_specific` | LMU | Estimated laps remaining on electrical energy. |
## Electronics and vehicle state

| Canonical name | ID | Type | Unit | Rate | Availability | Games | Meaning |
|---|---:|---|---|---|---|---|---|
| `vehicle.aids.traction_control_level` | `T` | `int32` | `count` | `normal` | `optional` | ACC, AC, AC EVO, iRacing, LMU | Traction control level, empty while the car has none. |
| `vehicle.aids.traction_control_cut` | `TC` | `int32` | `count` | `changes` | `game_specific` | ACC, AC EVO, iRacing, LMU | Traction control cut level, empty while the car has none. |
| `vehicle.aids.traction_control_active` | `20` | `boolean` | `boolean` | `fast` | `optional` | ACC, AC, AC EVO, LMU | Whether traction control is intervening. |
| `vehicle.aids.abs_level` | `A` | `int32` | `count` | `normal` | `optional` | ACC, AC, AC EVO, iRacing, LMU | ABS level, empty while the car has none. |
| `vehicle.aids.abs_active` | `21` | `boolean` | `boolean` | `fast` | `optional` | ACC, AC, AC EVO, LMU | Whether ABS is intervening. |
| `vehicle.pit_limiter` | `23` | `boolean` | `boolean` | `fast` | `common` | any | Whether the pit limiter is enabled. |
| `vehicle.in_pit_lane` | `24` | `boolean` | `boolean` | `normal` | `common` | any | Whether the vehicle is in the pit lane. |
| `vehicle.in_pit_box` | `25` | `boolean` | `boolean` | `normal` | `optional` | any | Whether the vehicle is stopped in its pit box. |
| `vehicle.pit_requested` | `26` | `boolean` | `boolean` | `changes` | `game_specific` | LMU | Whether a pit stop has been requested. |
| `vehicle.drs.available` | `27` | `boolean` | `boolean` | `normal` | `optional` | AC, iRacing | Whether DRS is available. |
| `vehicle.drs.active` | `28` | `boolean` | `boolean` | `fast` | `optional` | AC, iRacing | Whether DRS is active. |
| `vehicle.drs.state` | `Ds` | `uint32` | `code` | `changes` | `game_specific` | AC, iRacing | DRS as one code: 0 the car has none, 1 closed, 2 available, 3 open (AC, iRacing); empty in other games. |
| `vehicle.push_to_pass.active` | `2a` | `boolean` | `boolean` | `fast` | `optional` | any | Whether push-to-pass is active. |
| `vehicle.lights.beam` | `HL` | `uint32` | `position` | `changes` | `game_specific` | any | Headlights as a number: 0 off, 1 on, 2 high beam; many games report only 0 or 1. |
| `vehicle.lights.turn_left` | `TL` | `boolean` | `boolean` | `changes` | `optional` | any | Whether the left direction indicator is on. |
| `vehicle.lights.turn_right` | `TR` | `boolean` | `boolean` | `changes` | `optional` | any | Whether the right direction indicator is on. |
| `vehicle.lights.rain` | `RN` | `boolean` | `boolean` | `changes` | `game_specific` | any | Whether the rear rain light is on. |
| `vehicle.lights.flashing` | `Lf` | `boolean` | `boolean` | `changes` | `game_specific` | any | Whether the headlights are flashing. |
| `vehicle.wiper_level` | `WP` | `uint32` | `position` | `changes` | `game_specific` | any | Wiper speed as a number: 0 off, then the game's steps upward; ACC and LMU go to 3, AC EVO to 4. |
| `vehicle.damage.aero` | `2f` | `float32` | `percent` | `slow` | `game_specific` | ACC, AC, LMU | Aerodynamic damage level. |
| `vehicle.damage.front_grade` | `DF` | `uint32` | `count` | `slow` | `game_specific` | ACC, AC | Front damage grade the game reports, 0 for none. |
| `vehicle.damage.rear_grade` | `DB` | `uint32` | `count` | `slow` | `game_specific` | ACC, AC | Rear damage grade the game reports, 0 for none. |
| `vehicle.damage.left_grade` | `DL` | `uint32` | `count` | `slow` | `game_specific` | ACC, AC | Left damage grade the game reports, 0 for none. |
| `vehicle.damage.right_grade` | `DR` | `uint32` | `count` | `slow` | `game_specific` | ACC, AC | Right damage grade the game reports, 0 for none. |
| `vehicle.damage.repair_time` | `RT` | `uint32` | `millisecond` | `slow` | `game_specific` | iRacing, ACC | Pit time for repairs: iRacing's mandatory and optional repairs together as it reports them, or ACC's whole bodywork damage at an approximate 0.284 s a unit; empty for other games. |
| `vehicle.damage.front_repair_time` | `RF` | `uint32` | `millisecond` | `slow` | `game_specific` | ACC | Approximate pit time to repair the front bodywork: ACC's front damage at 0.284 s a unit; empty for other games. |
| `vehicle.damage.rear_repair_time` | `RB` | `uint32` | `millisecond` | `slow` | `game_specific` | ACC | Approximate pit time to repair the rear bodywork: ACC's rear damage at 0.284 s a unit; empty for other games. |
| `vehicle.damage.left_repair_time` | `RL` | `uint32` | `millisecond` | `slow` | `game_specific` | ACC | Approximate pit time to repair the left bodywork: ACC's left damage at 0.284 s a unit; empty for other games. |
| `vehicle.damage.right_repair_time` | `RR` | `uint32` | `millisecond` | `slow` | `game_specific` | ACC | Approximate pit time to repair the right bodywork: ACC's right damage at 0.284 s a unit; empty for other games. |
| `vehicle.damage.hits` | `DH` | `uint32` | `count` | `changes` | `computed` | any | Hits to the car in this session: one more at every rise in body damage or repair time, rises less than a second apart counting as one, so a dashboard can react to each hit; its value means nothing else. |
## Flags and messages

| Canonical name | ID | Type | Unit | Rate | Availability | Games | Meaning |
|---|---:|---|---|---|---|---|---|
| `session.flag.green` | `2j` | `boolean` | `boolean` | `normal` | `common` | any | Whether a green flag is active. Derived from `session.flag.bits`, bit 1; never sent. |
| `session.flag.yellow` | `2k` | `boolean` | `boolean` | `normal` | `common` | any | Whether a yellow flag is active. Derived from `session.flag.bits`, bit 2; never sent. |
| `session.flag.blue` | `2l` | `boolean` | `boolean` | `normal` | `common` | any | Whether a blue flag is active. Derived from `session.flag.bits`, bit 3; never sent. |
| `session.flag.white` | `2m` | `boolean` | `boolean` | `normal` | `optional` | any | Whether a white flag is active. Derived from `session.flag.bits`, bit 4; never sent. |
| `session.flag.red` | `2n` | `boolean` | `boolean` | `normal` | `game_specific` | any | Whether a red flag is active. Derived from `session.flag.bits`, bit 5; never sent. |
| `session.flag.black` | `2o` | `boolean` | `boolean` | `normal` | `optional` | any | Whether a black flag is active. Derived from `session.flag.bits`, bit 6; never sent. |
| `session.flag.checkered` | `2p` | `boolean` | `boolean` | `normal` | `common` | any | Whether a checkered flag is active. Derived from `session.flag.bits`, bit 7; never sent. |
| `session.flag.black_white` | `2q` | `boolean` | `boolean` | `normal` | `game_specific` | any | Whether a black-and-white warning flag is active (AC EVO, AMS2, RaceRoom; not checked). Derived from `session.flag.bits`, bit 8; never sent. |
| `session.flag.black_orange` | `2r` | `boolean` | `boolean` | `normal` | `optional` | any | Whether a black-and-orange mechanical flag is active. Derived from `session.flag.bits`, bit 9; never sent. |
| `session.flag.sector_1_yellow` | `Fa` | `boolean` | `boolean` | `normal` | `game_specific` | any | Whether a yellow flag is out in sector 1 (ACC, LMU). Derived from `session.flag.bits`, bit 10; never sent. |
| `session.flag.sector_2_yellow` | `Fb` | `boolean` | `boolean` | `normal` | `game_specific` | any | Whether a yellow flag is out in sector 2 (ACC, LMU). Derived from `session.flag.bits`, bit 11; never sent. |
| `session.flag.sector_3_yellow` | `Fc` | `boolean` | `boolean` | `normal` | `game_specific` | any | Whether a yellow flag is out in sector 3 (ACC, LMU). Derived from `session.flag.bits`, bit 12; never sent. |
| `session.flag.debris` | `Fd` | `boolean` | `boolean` | `normal` | `game_specific` | any | Whether the debris flag is out (iRacing; AC EVO not checked). Derived from `session.flag.bits`, bit 13; never sent. |
| `session.flag.slow_car` | `Fs` | `boolean` | `boolean` | `normal` | `game_specific` | any | Whether the white flag warns of a slow car ahead (ACC; AMS2 not checked). Derived from `session.flag.bits`, bit 14; never sent. |
| `session.flag.final_lap` | `Fl` | `boolean` | `boolean` | `normal` | `game_specific` | any | Whether the white flag marks the final lap (ACC; AMS2 not checked). Derived from `session.flag.bits`, bit 15; never sent. |
| `session.flag.double_yellow` | `Fy` | `boolean` | `boolean` | `normal` | `game_specific` | any | Whether the yellow flag is a double yellow (AMS2, not checked); ACC does not send it. Derived from `session.flag.bits`, bit 16; never sent. |
| `session.flag.sector_yellow` | `Fe` | `boolean` | `boolean` | `normal` | `game_specific` | any | Whether a yellow flag is out in any sector (ACC, LMU). Derived from `session.flag.bits`, bit 17; never sent. |
| `session.flag.full_course_yellow` | `Ff` | `boolean` | `boolean` | `normal` | `game_specific` | any | Whether the whole track is under yellow (not checked). Derived from `session.flag.bits`, bit 18; never sent. |
| `session.flag.one_to_green` | `Fg` | `boolean` | `boolean` | `normal` | `game_specific` | any | Whether the yellow ends after this lap (not checked). Derived from `session.flag.bits`, bit 19; never sent. |
| `session.flag.furled_black` | `Fk` | `boolean` | `boolean` | `normal` | `game_specific` | any | Whether the furled black flag warns of a penalty (not checked). Derived from `session.flag.bits`, bit 20; never sent. |
| `session.flag.disqualified` | `Fq` | `boolean` | `boolean` | `normal` | `game_specific` | any | Whether the player is disqualified (not checked). Derived from `session.flag.bits`, bit 21; never sent. |
| `session.spotter.left` | `Sb` | `boolean` | `boolean` | `normal` | `optional` | any | Whether a car is alongside on the left. Derived from `session.spotter.bits`, bit 1; never sent. |
| `session.spotter.right` | `Sc` | `boolean` | `boolean` | `normal` | `optional` | any | Whether a car is alongside on the right. Derived from `session.spotter.bits`, bit 2; never sent. |
| `session.spotter.either` | `Sd` | `boolean` | `boolean` | `normal` | `optional` | any | Whether a car is alongside on either side. Derived from `session.spotter.bits`, bit 3; never sent. |
| `session.start_lights` | `Se` | `uint32` | `code` | `normal` | `game_specific` | any | The start lights: 0 off, 1 ready, 2 set, 3 go for five seconds (not checked). |
| `session.local_yellow` | `2s` | `boolean` | `boolean` | `normal` | `game_specific` | iRacing, LMU | Whether a local yellow is active. |
| `session.safety_car` | `2t` | `boolean` | `boolean` | `normal` | `game_specific` | iRacing, LMU | Whether the safety car is active. |
| `session.penalty.active` | `2v` | `boolean` | `boolean` | `normal` | `game_specific` | ACC, AC, iRacing, LMU | Whether the player has an active penalty. |
| `session.penalty.type` | `2w` | `text` | `source` | `changes` | `game_specific` | ACC, AC, iRacing, LMU | Active penalty type; LMU shows how many penalties are left to serve. |
| `session.penalty.time` | `2x` | `int32` | `millisecond` | `changes` | `game_specific` | ACC, AC | Penalty time. |
## Track and weather

| Canonical name | ID | Type | Unit | Rate | Availability | Games | Meaning |
|---|---:|---|---|---|---|---|---|
| `track.name` | `2z` | `text` | `source` | `changes` | `common` | any | Track name. |
| `track.configuration` | `30` | `text` | `source` | `changes` | `optional` | any | Track configuration or layout. |
| `track.length` | `31` | `float32` | `meter` | `changes` | `common` | any | Track lap length. |
| `track.temperature` | `32` | `float32` | `celsius` | `slow` | `optional` | ACC, AC, AC EVO, iRacing, LMU | Track surface temperature. |
| `track.wetness` | `33` | `float32` | `percent` | `slow` | `game_specific` | ACC, iRacing, LMU | Track wetness level. |
| `track.condition` | `TK` | `text` | `source` | `slow` | `game_specific` | ACC, iRacing, LMU | Track condition in three letters, such as GRN, OPT, DMP or WET. |
| `track.map.outline` | `MO` | `text` | `source` | `normal` | `computed` | ACC, AC, AC EVO, LMU | One piece of the current track's outline, which the plugin sends over and over for the track map widget (ADR 0043). |
| `track.map.cars_1` | `MA` | `text` | `source` | `normal` | `computed` | ACC, AC, AC EVO, iRacing, LMU | Cars 1 to 21 of the track map, three characters each: the lap fraction, the role and the class (ADR 0043). |
| `track.map.cars_2` | `MB` | `text` | `source` | `normal` | `computed` | ACC, AC, AC EVO, iRacing, LMU | Cars 22 to 42 of the track map, three characters each: the lap fraction, the role and the class (ADR 0043). |
| `track.map.cars_3` | `MC` | `text` | `source` | `normal` | `computed` | ACC, AC, AC EVO, iRacing, LMU | Cars 43 to 63 of the track map, three characters each: the lap fraction, the role and the class (ADR 0043). |
| `track.map.cars_4` | `MD` | `text` | `source` | `normal` | `computed` | ACC, AC, AC EVO, iRacing, LMU | Cars 64 to 84 of the track map, three characters each: the lap fraction, the role and the class (ADR 0043). |
| `track.map.cars_by_position` | `MP` | `boolean` | `boolean` | `changes` | `computed` | ACC, AC, AC EVO, iRacing, LMU | Whether each car's place among the track map's cars is its overall position, so the board can write it on the car's dot; 0 while a car is left out ahead of another, such as one in its garage, and empty from a plugin that sends them in another order. |
| `environment.air_temperature` | `34` | `float32` | `celsius` | `slow` | `optional` | ACC, AC, AC EVO, iRacing, LMU | Ambient air temperature. |
| `environment.rain_level` | `35` | `float32` | `percent` | `slow` | `game_specific` | ACC, iRacing, LMU | Rain intensity. |
| `environment.wind_speed` | `36` | `float32` | `meter_per_second` | `slow` | `game_specific` | ACC, iRacing | Wind speed. |
| `environment.wind_direction` | `37` | `float32` | `degree` | `slow` | `game_specific` | ACC, iRacing | Wind direction. |
| `environment.time_of_day` | `Td` | `uint32` | `millisecond` | `slow` | `game_specific` | ACC, iRacing, LMU | Time of day in the session as milliseconds after midnight. |
| `environment.cloud_level` | `39` | `float32` | `percent` | `slow` | `game_specific` | iRacing, LMU | Cloud cover level. |
| `environment.rain_forecast_10` | `W1` | `float32` | `percent` | `changes` | `game_specific` | ACC | Rain intensity forecast in 10 minutes, on the scale of environment.rain_level. |
| `environment.rain_forecast_30` | `W3` | `float32` | `percent` | `changes` | `game_specific` | ACC | Rain intensity forecast in 30 minutes, on the scale of environment.rain_level. |
## Motion and vehicle physics

| Canonical name | ID | Type | Unit | Rate | Availability | Games | Meaning |
|---|---:|---|---|---|---|---|---|
| `motion.g_force_longitudinal` | `3e` | `float32` | `g` | `fast` | `optional` | any | Longitudinal G force. |
| `motion.g_force_lateral` | `3f` | `float32` | `g` | `fast` | `optional` | any | Lateral G force. |
| `motion.g_force_vertical` | `3g` | `float32` | `g` | `fast` | `optional` | any | Vertical G force. |
| `motion.pitch` | `3h` | `float32` | `degree` | `fast` | `optional` | any | Vehicle pitch angle. |
| `motion.roll` | `3i` | `float32` | `degree` | `fast` | `optional` | any | Vehicle roll angle. |
| `motion.yaw` | `3j` | `float32` | `degree` | `fast` | `optional` | any | Vehicle yaw angle. |
| `motion.slip_angle` | `3k` | `float32` | `degree` | `fast` | `computed` | any | Vehicle slip angle from the local velocity. |
| `motion.ffb_force` | `3l` | `float32` | `normalized` | `fast` | `game_specific` | ACC, AC, iRacing | Current force-feedback signal. |
## PC inputs

| Canonical name | ID | Type | Unit | Rate | Availability | Games | Meaning |
|---|---:|---|---|---|---|---|---|
| `input.buttons` | `IB` | `uint32` | `bitmask` | `fast` | `computed` | any | Logical buttons held down, bit 0 being button 1. Set by the SimHub plugin from the PC inputs the modules document names and from its ButtonN actions; 0 when nothing is pressed. |
| `input.switch` | `IS` | `uint32` | `position` | `fast` | `computed` | any | Position of the multi-position switch, counted from 1, as the SimHub plugin reads it from the PC inputs the modules document names or its SwitchPositionN actions; 0 while no position is known. |
| `input.led_profile` | `IP` | `uint32` | `position` | `changes` | `computed` | any | The LED profile the game and the car call for, counted from 1, by the choices of the modules document. Set by the SimHub plugin; empty without a game. |
## Tyres

| Canonical name | ID | Type | Unit | Rate | Availability | Games | Meaning |
|---|---:|---|---|---|---|---|---|
| `tyre.compound` | `TY` | `text` | `source` | `changes` | `game_specific` | ACC | Tyre compound in capitals with the set where the game numbers one, such as DRY 3 or WET 1 in ACC; empty when the game names none. |
| `tyre.held` | `He` | `boolean` | `boolean` | `slow` | `computed` | any | Whether the tyre values are held: the Lovely Plugin keeps the last good ones while the game sends none, as in the garage. Always false without TeamLINQ. |
| `tyre.front.compound` | `Hf` | `text` | `source` | `changes` | `computed` | any | Front tyre compound in capitals: the front tyres' compound from TeamLINQ, both names joined by / when they differ, otherwise DRY or WET where the game reports it, as in ACC. Empty when neither names one. |
| `tyre.rear.compound` | `Hg` | `text` | `source` | `changes` | `computed` | any | Rear tyre compound in capitals: the rear tyres' compound from TeamLINQ, both names joined by / when they differ, otherwise DRY or WET where the game reports it, as in ACC. Empty when neither names one. |
## Track and weather

| Canonical name | ID | Type | Unit | Rate | Availability | Games | Meaning |
|---|---:|---|---|---|---|---|---|
| `environment.weather_code` | `WX` | `uint32` | `position` | `slow` | `game_specific` | ACC, iRacing, LMU | Weather now as a code: 0 clear by day, 1 clear by night, 2 drizzle, 3 light rain, 4 medium rain, 5 heavy rain, 6 storm, 7 cloudy, 8 heavy cloud, 9 overcast by day, 10 overcast by night. |
| `environment.weather_code_10` | `X1` | `uint32` | `position` | `slow` | `game_specific` | ACC | Weather in 10 minutes, coded like environment.weather_code. |
| `environment.weather_code_30` | `X3` | `uint32` | `position` | `slow` | `game_specific` | ACC | Weather in 30 minutes, coded like environment.weather_code. |
| `track.condition_level` | `TG` | `uint32` | `position` | `slow` | `game_specific` | ACC, iRacing, LMU | Track condition as a level: 0 green, 1 fast, 2 optimum or dry, 3 greasy, 4 damp, 5 wet, 6 flooded. |
## Session and position

| Canonical name | ID | Type | Unit | Rate | Availability | Games | Meaning |
|---|---:|---|---|---|---|---|---|
| `vehicle.pit_stop_time` | `PS` | `uint32` | `millisecond` | `changes` | `computed` | any | Time of the player's last pit stop, from entering the pit lane to leaving it; empty before the first stop of the session. |
| `session.stint.time` | `St` | `uint32` | `millisecond` | `normal` | `computed` | any | Time driven since the last pit exit or the start of the session; it holds in the pits, in menus and while the game is paused. |
| `session.stint.lap` | `Sl` | `uint32` | `count` | `changes` | `computed` | any | The lap of the current stint, 1 on the lap the player leaves the pit lane or the session begins. |
## Fuel and energy

| Canonical name | ID | Type | Unit | Rate | Availability | Games | Meaning |
|---|---:|---|---|---|---|---|---|
| `vehicle.energy.virtual_last_lap` | `VL` | `float32` | `percent` | `changes` | `game_specific` | LMU | Virtual energy used on the last lap clear of the pits, as a percentage of the tank, as LMU reports it. |
## Session and position

| Canonical name | ID | Type | Unit | Rate | Availability | Games | Meaning |
|---|---:|---|---|---|---|---|---|
| `session.game_running` | `GR` | `boolean` | `boolean` | `changes` | `common` | any | Whether SimHub has a game running; 0 while none does. |
## Laps and sectors

| Canonical name | ID | Type | Unit | Rate | Availability | Games | Meaning |
|---|---:|---|---|---|---|---|---|
| `session.sector.1_gap` | `G1` | `int32` | `millisecond` | `changes` | `computed` | any | Sector one's split against a reference: in a race the last lap's for this lap and the personal best for the last lap's row, otherwise the session's best split, then the personal best. 0 without a reference, empty while the sector runs, and the finished lap's for five seconds after the line. |
| `session.sector.2_gap` | `G2` | `int32` | `millisecond` | `changes` | `computed` | any | Sector two's split against a reference: in a race the last lap's for this lap and the personal best for the last lap's row, otherwise the session's best split, then the personal best. 0 without a reference, empty while the sector runs, and the finished lap's for five seconds after the line. |
| `session.sector.3_gap` | `G3` | `int32` | `millisecond` | `changes` | `computed` | any | Sector three's split against a reference: in a race the last lap's for this lap and the personal best for the last lap's row, otherwise the session's best split, then the personal best. 0 without a reference, empty while the sector runs, and the finished lap's for five seconds after the line. |
## Flags and messages

| Canonical name | ID | Type | Unit | Rate | Availability | Games | Meaning |
|---|---:|---|---|---|---|---|---|
| `session.flag.bits` | `FB` | `uint32` | `bitmask` | `normal` | `common` | any | The flags shown now as one number, one bit each: 1 green, 2 yellow, 3 blue, 4 white, 5 red, 6 black, 7 chequered, 8 black and white, 9 black and orange, 10 to 12 a yellow in sector 1 to 3, 13 debris, 14 slow car, 15 final lap, 16 double yellow, 17 a yellow in any sector, 18 full course yellow, 19 one lap to green, 20 furled black, 21 disqualified (ADR 0049). |
| `session.spotter.bits` | `Sa` | `uint32` | `bitmask` | `normal` | `optional` | any | The cars alongside as one number, one bit each: 1 a car on the left, 2 a car on the right, 3 a car on either side. |
## Session and position

| Canonical name | ID | Type | Unit | Rate | Availability | Games | Meaning |
|---|---:|---|---|---|---|---|---|
| `session.standings.leader_row` | `Z1` | `text` | `source` | `normal` | `computed` | any | The overall leader as one row of \|-separated columns: name, car, class, class_index, last_lap; read through the derived session.standings.leader.* fields (ADR 0049). |
| `session.standings.ahead_row` | `Z2` | `text` | `source` | `normal` | `computed` | any | The car one place ahead overall as one row of \|-separated columns: position, name, car, class, class_index, gap; read through the derived session.standings.ahead.* fields (ADR 0049). |
| `session.standings.player_row` | `Z3` | `text` | `source` | `normal` | `computed` | any | The player in the overall standings as one row of \|-separated columns: class, class_index, car, gap; read through the derived session.standings.player.* fields (ADR 0049). |
| `session.standings.behind_row` | `Z4` | `text` | `source` | `normal` | `computed` | any | The car one place behind overall as one row of \|-separated columns: position, name, car, class, class_index, gap; read through the derived session.standings.behind.* fields (ADR 0049). |
| `session.class_standings.leader_row` | `Z5` | `text` | `source` | `normal` | `computed` | any | The leader of the player's class as one row of \|-separated columns: name, car, last_lap; read through the derived session.class_standings.leader.* fields (ADR 0049). |
| `session.class_standings.ahead_row` | `Z6` | `text` | `source` | `normal` | `computed` | any | The car one place ahead in the player's class as one row of \|-separated columns: position, name, car, gap, interval; read through the derived session.class_standings.ahead.* fields (ADR 0049). |
| `session.class_standings.player_row` | `Z7` | `text` | `source` | `normal` | `computed` | any | The player in the class standings as one row of \|-separated columns: gap; read through the derived session.class_standings.player.* fields (ADR 0049). |
| `session.class_standings.behind_row` | `Z8` | `text` | `source` | `normal` | `computed` | any | The car one place behind in the player's class as one row of \|-separated columns: position, name, car, gap, interval; read through the derived session.class_standings.behind.* fields (ADR 0049). |
| `session.class_rival.ahead_row` | `C0` | `text` | `source` | `normal` | `computed` | any | The car one class place ahead, the class leader included, as one row of \|-separated columns: class position, class, name, gap, laps, last lap, best lap, last lap status, best lap status, class colour index; read through the derived session.class_rival.ahead.* fields (ADR 0049). |
| `session.class_rival.behind_row` | `C1` | `text` | `source` | `normal` | `computed` | any | The car one class place behind in the player's class as one row of \|-separated columns: class position, class, name, gap, laps, last lap, best lap, last lap status, best lap status, class colour index; read through the derived session.class_rival.behind.* fields (ADR 0049). |
| `session.class_rival.trend` | `C2` | `int32` | `code` | `normal` | `computed` | any | Whether the player gains on the class neighbours: 1 closing on the car ahead or pulling away from the car behind, -1 the opposite, 0 no change; empty unless both neighbours are there. |
| `session.class_rival.ahead.position` | `C3` | `uint32` | `count` | `normal` | `computed` | any | Class position of the car one class place ahead. Derived from `session.class_rival.ahead_row`, column 0; never sent. |
| `session.class_rival.ahead.class` | `C4` | `text` | `source` | `normal` | `computed` | any | Short class name of the car one class place ahead. Derived from `session.class_rival.ahead_row`, column 1; never sent. |
| `session.class_rival.ahead.name` | `C5` | `text` | `source` | `normal` | `computed` | any | Name of the driver one class place ahead, as the first initial and the surname. Derived from `session.class_rival.ahead_row`, column 2; never sent. |
| `session.class_rival.ahead.gap` | `C6` | `text` | `source` | `normal` | `computed` | any | Gap to the car one class place ahead, signed with 2, 1 or 0 decimals: on track in a race, between best laps in other sessions. Derived from `session.class_rival.ahead_row`, column 3; never sent. |
| `session.class_rival.ahead.laps` | `C7` | `text` | `source` | `normal` | `computed` | any | Lap difference to the car one class place ahead in a race, such as +1L; empty in other sessions. Derived from `session.class_rival.ahead_row`, column 4; never sent. |
| `session.class_rival.ahead.last_lap` | `C8` | `uint32` | `millisecond` | `normal` | `computed` | any | Last lap time of the car one class place ahead. Derived from `session.class_rival.ahead_row`, column 5; never sent. |
| `session.class_rival.ahead.best_lap` | `C9` | `uint32` | `millisecond` | `normal` | `computed` | any | Best lap time of the car one class place ahead. Derived from `session.class_rival.ahead_row`, column 6; never sent. |
| `session.class_rival.ahead.last_status` | `CA` | `uint32` | `code` | `normal` | `computed` | any | 1 for the last lap of the car one class place ahead, 2 when it is at or under the session best. Derived from `session.class_rival.ahead_row`, column 7; never sent. |
| `session.class_rival.ahead.best_status` | `CB` | `uint32` | `code` | `normal` | `computed` | any | 1 for the best lap of the car one class place ahead, 2 when it is the session best. Derived from `session.class_rival.ahead_row`, column 8; never sent. |
| `session.class_rival.ahead.class_index` | `CC` | `uint32` | `count` | `normal` | `computed` | any | Class of the car one class place ahead, 1 to 4: classes ranked by best lap once every class has one, until then by the place of each class's leading car; empty in a one-class session. Derived from `session.class_rival.ahead_row`, column 9; never sent. |
| `session.class_rival.behind.position` | `CD` | `uint32` | `count` | `normal` | `computed` | any | Class position of the car one class place behind. Derived from `session.class_rival.behind_row`, column 0; never sent. |
| `session.class_rival.behind.class` | `CE` | `text` | `source` | `normal` | `computed` | any | Short class name of the car one class place behind. Derived from `session.class_rival.behind_row`, column 1; never sent. |
| `session.class_rival.behind.name` | `CF` | `text` | `source` | `normal` | `computed` | any | Name of the driver one class place behind, as the first initial and the surname. Derived from `session.class_rival.behind_row`, column 2; never sent. |
| `session.class_rival.behind.gap` | `CG` | `text` | `source` | `normal` | `computed` | any | Gap to the car one class place behind, signed with 2, 1 or 0 decimals: on track in a race, between best laps in other sessions. Derived from `session.class_rival.behind_row`, column 3; never sent. |
| `session.class_rival.behind.laps` | `CH` | `text` | `source` | `normal` | `computed` | any | Lap difference to the car one class place behind in a race, such as +1L; empty in other sessions. Derived from `session.class_rival.behind_row`, column 4; never sent. |
| `session.class_rival.behind.last_lap` | `CI` | `uint32` | `millisecond` | `normal` | `computed` | any | Last lap time of the car one class place behind. Derived from `session.class_rival.behind_row`, column 5; never sent. |
| `session.class_rival.behind.best_lap` | `CJ` | `uint32` | `millisecond` | `normal` | `computed` | any | Best lap time of the car one class place behind. Derived from `session.class_rival.behind_row`, column 6; never sent. |
| `session.class_rival.behind.last_status` | `CK` | `uint32` | `code` | `normal` | `computed` | any | 1 for the last lap of the car one class place behind, 2 when it is at or under the session best. Derived from `session.class_rival.behind_row`, column 7; never sent. |
| `session.class_rival.behind.best_status` | `CL` | `uint32` | `code` | `normal` | `computed` | any | 1 for the best lap of the car one class place behind, 2 when it is the session best. Derived from `session.class_rival.behind_row`, column 8; never sent. |
| `session.class_rival.behind.class_index` | `CM` | `uint32` | `count` | `normal` | `computed` | any | Class of the car one class place behind, 1 to 4: classes ranked by best lap once every class has one, until then by the place of each class's leading car; empty in a one-class session. Derived from `session.class_rival.behind_row`, column 9; never sent. |
| `session.standings.table_1` | `Y1` | `text` | `source` | `normal` | `computed` | any | Standings table row 1, the overall leader, as \|-separated cells: position, class, class index, name, the gap (in a race the interval to the row above, L and the lap on the leader's row; otherwise the best lap's deficit to the leader), last lap and best lap as m:ss.fff, 1 on the player's row, then the last and the best lap's state: 0 none, 1 set, 2 no slower than the session's fastest lap so far (ADR 0050). |
| `session.standings.table_2` | `Y2` | `text` | `source` | `normal` | `computed` | any | Standings table row 2, the next car in the window round the player, as \|-separated cells: position, class, class index, name, the gap (in a race the interval to the row above, L and the lap on the leader's row; otherwise the best lap's deficit to the leader), last lap and best lap as m:ss.fff, 1 on the player's row, then the last and the best lap's state: 0 none, 1 set, 2 no slower than the session's fastest lap so far (ADR 0050). |
| `session.standings.table_3` | `Y3` | `text` | `source` | `normal` | `computed` | any | Standings table row 3, the next car in the window round the player, as \|-separated cells: position, class, class index, name, the gap (in a race the interval to the row above, L and the lap on the leader's row; otherwise the best lap's deficit to the leader), last lap and best lap as m:ss.fff, 1 on the player's row, then the last and the best lap's state: 0 none, 1 set, 2 no slower than the session's fastest lap so far (ADR 0050). |
| `session.standings.table_4` | `Y4` | `text` | `source` | `normal` | `computed` | any | Standings table row 4, the next car in the window round the player, as \|-separated cells: position, class, class index, name, the gap (in a race the interval to the row above, L and the lap on the leader's row; otherwise the best lap's deficit to the leader), last lap and best lap as m:ss.fff, 1 on the player's row, then the last and the best lap's state: 0 none, 1 set, 2 no slower than the session's fastest lap so far (ADR 0050). |
| `session.standings.table_5` | `Y5` | `text` | `source` | `normal` | `computed` | any | Standings table row 5, the next car in the window round the player, as \|-separated cells: position, class, class index, name, the gap (in a race the interval to the row above, L and the lap on the leader's row; otherwise the best lap's deficit to the leader), last lap and best lap as m:ss.fff, 1 on the player's row, then the last and the best lap's state: 0 none, 1 set, 2 no slower than the session's fastest lap so far (ADR 0050). |
| `session.standings.table_6` | `Y6` | `text` | `source` | `normal` | `computed` | any | Standings table row 6, the next car in the window round the player, as \|-separated cells: position, class, class index, name, the gap (in a race the interval to the row above, L and the lap on the leader's row; otherwise the best lap's deficit to the leader), last lap and best lap as m:ss.fff, 1 on the player's row, then the last and the best lap's state: 0 none, 1 set, 2 no slower than the session's fastest lap so far (ADR 0050). |
| `session.standings.table_7` | `Y7` | `text` | `source` | `normal` | `computed` | any | Standings table row 7, the next car in the window round the player, as \|-separated cells: position, class, class index, name, the gap (in a race the interval to the row above, L and the lap on the leader's row; otherwise the best lap's deficit to the leader), last lap and best lap as m:ss.fff, 1 on the player's row, then the last and the best lap's state: 0 none, 1 set, 2 no slower than the session's fastest lap so far (ADR 0050). |
| `session.standings.table_8` | `Y8` | `text` | `source` | `normal` | `computed` | any | Standings table row 8, the next car in the window round the player, as \|-separated cells: position, class, class index, name, the gap (in a race the interval to the row above, L and the lap on the leader's row; otherwise the best lap's deficit to the leader), last lap and best lap as m:ss.fff, 1 on the player's row, then the last and the best lap's state: 0 none, 1 set, 2 no slower than the session's fastest lap so far (ADR 0050). |
| `session.standings.table_9` | `Y9` | `text` | `source` | `normal` | `computed` | any | Standings table row 9, the next car in the window round the player, as \|-separated cells: position, class, class index, name, the gap (in a race the interval to the row above, L and the lap on the leader's row; otherwise the best lap's deficit to the leader), last lap and best lap as m:ss.fff, 1 on the player's row, then the last and the best lap's state: 0 none, 1 set, 2 no slower than the session's fastest lap so far (ADR 0050). |
| `session.standings.table_10` | `YA` | `text` | `source` | `normal` | `computed` | any | Standings table row 10, the next car in the window round the player, as \|-separated cells: position, class, class index, name, the gap (in a race the interval to the row above, L and the lap on the leader's row; otherwise the best lap's deficit to the leader), last lap and best lap as m:ss.fff, 1 on the player's row, then the last and the best lap's state: 0 none, 1 set, 2 no slower than the session's fastest lap so far (ADR 0050). |
| `session.standings.table_11` | `YB` | `text` | `source` | `normal` | `computed` | any | Standings table row 11, the next car in the window round the player, as \|-separated cells: position, class, class index, name, the gap (in a race the interval to the row above, L and the lap on the leader's row; otherwise the best lap's deficit to the leader), last lap and best lap as m:ss.fff, 1 on the player's row, then the last and the best lap's state: 0 none, 1 set, 2 no slower than the session's fastest lap so far (ADR 0050); empty while session.standings.fastest_row holds a lap, so its footer covers no car. |
| `session.relative.table_1` | `R0` | `text` | `source` | `normal` | `computed` | any | Row 1 of the relative table around the player on track (row 6 is the player, 5 cars ahead above it, 5 behind below), with the standings table's columns and the on-track gap to the player (ADR 0050). |
| `session.relative.table_2` | `R1` | `text` | `source` | `normal` | `computed` | any | Row 2 of the relative table around the player on track (row 6 is the player, 5 cars ahead above it, 5 behind below), with the standings table's columns and the on-track gap to the player (ADR 0050). |
| `session.relative.table_3` | `R2` | `text` | `source` | `normal` | `computed` | any | Row 3 of the relative table around the player on track (row 6 is the player, 5 cars ahead above it, 5 behind below), with the standings table's columns and the on-track gap to the player (ADR 0050). |
| `session.relative.table_4` | `R3` | `text` | `source` | `normal` | `computed` | any | Row 4 of the relative table around the player on track (row 6 is the player, 5 cars ahead above it, 5 behind below), with the standings table's columns and the on-track gap to the player (ADR 0050). |
| `session.relative.table_5` | `R4` | `text` | `source` | `normal` | `computed` | any | Row 5 of the relative table around the player on track (row 6 is the player, 5 cars ahead above it, 5 behind below), with the standings table's columns and the on-track gap to the player (ADR 0050). |
| `session.relative.table_6` | `R5` | `text` | `source` | `normal` | `computed` | any | Row 6 of the relative table around the player on track (row 6 is the player, 5 cars ahead above it, 5 behind below), with the standings table's columns and the on-track gap to the player (ADR 0050). |
| `session.relative.table_7` | `R6` | `text` | `source` | `normal` | `computed` | any | Row 7 of the relative table around the player on track (row 6 is the player, 5 cars ahead above it, 5 behind below), with the standings table's columns and the on-track gap to the player (ADR 0050). |
| `session.relative.table_8` | `R7` | `text` | `source` | `normal` | `computed` | any | Row 8 of the relative table around the player on track (row 6 is the player, 5 cars ahead above it, 5 behind below), with the standings table's columns and the on-track gap to the player (ADR 0050). |
| `session.relative.table_9` | `R8` | `text` | `source` | `normal` | `computed` | any | Row 9 of the relative table around the player on track (row 6 is the player, 5 cars ahead above it, 5 behind below), with the standings table's columns and the on-track gap to the player (ADR 0050). |
| `session.relative.table_10` | `R9` | `text` | `source` | `normal` | `computed` | any | Row 10 of the relative table around the player on track (row 6 is the player, 5 cars ahead above it, 5 behind below), with the standings table's columns and the on-track gap to the player (ADR 0050). |
| `session.relative.table_11` | `RA` | `text` | `source` | `normal` | `computed` | any | Row 11 of the relative table around the player on track (row 6 is the player, 5 cars ahead above it, 5 behind below), with the standings table's columns and the on-track gap to the player (ADR 0050); empty while session.standings.fastest_row holds a lap, so its footer covers no car. |
| `session.standings.fastest_row` | `RC` | `text` | `source` | `normal` | `computed` | any | The session's fastest lap, of the player's class when several classes run, as one row of \|-separated columns: label, position, name, time; read through the derived session.standings.fastest.* fields (ADR 0049). |
| `session.standings.fastest.label` | `RD` | `text` | `source` | `normal` | `computed` | any | FASTEST LAP, or FASTEST IN CLASS when several classes run. Derived from `session.standings.fastest_row`, column 0; never sent. |
| `session.standings.fastest.position` | `RE` | `text` | `source` | `normal` | `computed` | any | Position of the car with the fastest lap, such as P3. Derived from `session.standings.fastest_row`, column 1; never sent. |
| `session.standings.fastest.name` | `RG` | `text` | `source` | `normal` | `computed` | any | Surname of the driver with the fastest lap. Derived from `session.standings.fastest_row`, column 2; never sent. |
| `session.standings.fastest.time` | `RH` | `text` | `source` | `normal` | `computed` | any | The fastest lap time as m:ss.fff. Derived from `session.standings.fastest_row`, column 3; never sent. |
## Display units

| Canonical name | ID | Type | Unit | Rate | Availability | Games | Meaning |
|---|---:|---|---|---|---|---|---|
| `units.speed` | `Us` | `uint32` | `code` | `changes` | `computed` | any | Speed unit SimHub shows: 0 km/h, 1 mph, 2 knots. |
| `units.pressure` | `Up` | `uint32` | `code` | `changes` | `computed` | any | Pressure unit SimHub shows: 0 kPa, 1 bar, 2 psi. |
| `units.temperature` | `Ut` | `uint32` | `code` | `changes` | `computed` | any | Temperature unit SimHub shows: 0 °C, 1 °F, 2 K. |
| `units.volume` | `Uv` | `uint32` | `code` | `changes` | `computed` | any | Fuel volume unit SimHub shows: 0 litres, 1 gallons. |
## Flags and messages

| Canonical name | ID | Type | Unit | Rate | Availability | Games | Meaning |
|---|---:|---|---|---|---|---|---|
| `session.flag.primary` | `Fp` | `uint32` | `code` | `changes` | `computed` | any | The flag SimHub names now as a code, 0 for none. |
## Session and position

| Canonical name | ID | Type | Unit | Rate | Availability | Games | Meaning |
|---|---:|---|---|---|---|---|---|
| `session.kind` | `Sk` | `uint32` | `code` | `changes` | `computed` | any | Session kind: 0 unknown, 1 practice, 2 qualifying, 3 race, 4 warm-up. |
| `session.game` | `Gm` | `uint32` | `code` | `changes` | `computed` | any | The game running: 0 another game, 1 ACC, 2 iRacing, 3 LMU, 4 AC, 5 AC EVO; empty without a game. |
## Tyres

| Canonical name | ID | Type | Unit | Rate | Availability | Games | Meaning |
|---|---:|---|---|---|---|---|---|
| `tyre.front_left.pressure` | `3m` | `float32` | `kilopascal` | `slow` | `optional` | any | Tyre pressure at the front-left wheel, empty while the game reports none. |
| `tyre.front_right.pressure` | `3n` | `float32` | `kilopascal` | `slow` | `optional` | any | Tyre pressure at the front-right wheel, empty while the game reports none. |
| `tyre.rear_left.pressure` | `3o` | `float32` | `kilopascal` | `slow` | `optional` | any | Tyre pressure at the rear-left wheel, empty while the game reports none. |
| `tyre.rear_right.pressure` | `3p` | `float32` | `kilopascal` | `slow` | `optional` | any | Tyre pressure at the rear-right wheel, empty while the game reports none. |
| `tyre.front_left.temperature` | `3q` | `float32` | `celsius` | `slow` | `optional` | LMU | Average tyre temperature at the front-left wheel; in LMU the mean of the inner layer. |
| `tyre.front_right.temperature` | `3r` | `float32` | `celsius` | `slow` | `optional` | LMU | Average tyre temperature at the front-right wheel; in LMU the mean of the inner layer. |
| `tyre.rear_left.temperature` | `3s` | `float32` | `celsius` | `slow` | `optional` | LMU | Average tyre temperature at the rear-left wheel; in LMU the mean of the inner layer. |
| `tyre.rear_right.temperature` | `3t` | `float32` | `celsius` | `slow` | `optional` | LMU | Average tyre temperature at the rear-right wheel; in LMU the mean of the inner layer. |
| `tyre.front_left.temperature_inner` | `3u` | `float32` | `celsius` | `slow` | `optional` | any | Inner tyre temperature at the front-left wheel. |
| `tyre.front_right.temperature_inner` | `3v` | `float32` | `celsius` | `slow` | `optional` | any | Inner tyre temperature at the front-right wheel. |
| `tyre.rear_left.temperature_inner` | `3w` | `float32` | `celsius` | `slow` | `optional` | any | Inner tyre temperature at the rear-left wheel. |
| `tyre.rear_right.temperature_inner` | `3x` | `float32` | `celsius` | `slow` | `optional` | any | Inner tyre temperature at the rear-right wheel. |
| `tyre.front_left.temperature_middle` | `3y` | `float32` | `celsius` | `slow` | `optional` | any | Middle tyre temperature at the front-left wheel. |
| `tyre.front_right.temperature_middle` | `3z` | `float32` | `celsius` | `slow` | `optional` | any | Middle tyre temperature at the front-right wheel. |
| `tyre.rear_left.temperature_middle` | `40` | `float32` | `celsius` | `slow` | `optional` | any | Middle tyre temperature at the rear-left wheel. |
| `tyre.rear_right.temperature_middle` | `41` | `float32` | `celsius` | `slow` | `optional` | any | Middle tyre temperature at the rear-right wheel. |
| `tyre.front_left.temperature_outer` | `42` | `float32` | `celsius` | `slow` | `optional` | any | Outer tyre temperature at the front-left wheel. |
| `tyre.front_right.temperature_outer` | `43` | `float32` | `celsius` | `slow` | `optional` | any | Outer tyre temperature at the front-right wheel. |
| `tyre.rear_left.temperature_outer` | `44` | `float32` | `celsius` | `slow` | `optional` | any | Outer tyre temperature at the rear-left wheel. |
| `tyre.rear_right.temperature_outer` | `45` | `float32` | `celsius` | `slow` | `optional` | any | Outer tyre temperature at the rear-right wheel. |
| `tyre.front_left.temperature_surface` | `Ja` | `float32` | `celsius` | `slow` | `game_specific` | AC, AC EVO, LMU | Mean surface temperature across the tread of the front-left tyre. |
| `tyre.front_right.temperature_surface` | `Jb` | `float32` | `celsius` | `slow` | `game_specific` | AC, AC EVO, LMU | Mean surface temperature across the tread of the front-right tyre. |
| `tyre.rear_left.temperature_surface` | `Jc` | `float32` | `celsius` | `slow` | `game_specific` | AC, AC EVO, LMU | Mean surface temperature across the tread of the rear-left tyre. |
| `tyre.rear_right.temperature_surface` | `Jd` | `float32` | `celsius` | `slow` | `game_specific` | AC, AC EVO, LMU | Mean surface temperature across the tread of the rear-right tyre. |
| `tyre.front_left.carcass_temperature` | `46` | `float32` | `celsius` | `slow` | `game_specific` | ACC, AC, LMU | Tyre carcass temperature at the front-left wheel. |
| `tyre.front_right.carcass_temperature` | `47` | `float32` | `celsius` | `slow` | `game_specific` | ACC, AC, LMU | Tyre carcass temperature at the front-right wheel. |
| `tyre.rear_left.carcass_temperature` | `48` | `float32` | `celsius` | `slow` | `game_specific` | ACC, AC, LMU | Tyre carcass temperature at the rear-left wheel. |
| `tyre.rear_right.carcass_temperature` | `49` | `float32` | `celsius` | `slow` | `game_specific` | ACC, AC, LMU | Tyre carcass temperature at the rear-right wheel. |
| `tyre.front_left.wear` | `4e` | `float32` | `percent` | `slow` | `optional` | any | Tyre wear at the front-left wheel, empty while the game reports none. |
| `tyre.front_right.wear` | `4f` | `float32` | `percent` | `slow` | `optional` | any | Tyre wear at the front-right wheel, empty while the game reports none. |
| `tyre.rear_left.wear` | `4g` | `float32` | `percent` | `slow` | `optional` | any | Tyre wear at the rear-left wheel, empty while the game reports none. |
| `tyre.rear_right.wear` | `4h` | `float32` | `percent` | `slow` | `optional` | any | Tyre wear at the rear-right wheel, empty while the game reports none. |
| `tyre.front_left.detached` | `4i` | `boolean` | `boolean` | `changes` | `game_specific` | LMU | Whether the front-left wheel is detached. |
| `tyre.front_right.detached` | `4j` | `boolean` | `boolean` | `changes` | `game_specific` | LMU | Whether the front-right wheel is detached. |
| `tyre.rear_left.detached` | `4k` | `boolean` | `boolean` | `changes` | `game_specific` | LMU | Whether the rear-left wheel is detached. |
| `tyre.rear_right.detached` | `4l` | `boolean` | `boolean` | `changes` | `game_specific` | LMU | Whether the rear-right wheel is detached. |
| `tyre.front_left.punctured` | `4m` | `boolean` | `boolean` | `normal` | `game_specific` | LMU | Whether the front-left tyre is punctured. |
| `tyre.front_right.punctured` | `4n` | `boolean` | `boolean` | `normal` | `game_specific` | LMU | Whether the front-right tyre is punctured. |
| `tyre.rear_left.punctured` | `4o` | `boolean` | `boolean` | `normal` | `game_specific` | LMU | Whether the rear-left tyre is punctured. |
| `tyre.rear_right.punctured` | `4p` | `boolean` | `boolean` | `normal` | `game_specific` | LMU | Whether the rear-right tyre is punctured. |
| `tyre.front_left.slip` | `4u` | `float32` | `normalized` | `fast` | `game_specific` | ACC, AC | Wheel slip at the front-left wheel. |
| `tyre.front_right.slip` | `4v` | `float32` | `normalized` | `fast` | `game_specific` | ACC, AC | Wheel slip at the front-right wheel. |
| `tyre.rear_left.slip` | `4w` | `float32` | `normalized` | `fast` | `game_specific` | ACC, AC | Wheel slip at the rear-left wheel. |
| `tyre.rear_right.slip` | `4x` | `float32` | `normalized` | `fast` | `game_specific` | ACC, AC | Wheel slip at the rear-right wheel. |
| `tyre.front_left.load` | `4y` | `float32` | `newton` | `fast` | `game_specific` | AC, LMU | Vertical tyre load at the front-left wheel. |
| `tyre.front_right.load` | `4z` | `float32` | `newton` | `fast` | `game_specific` | AC, LMU | Vertical tyre load at the front-right wheel. |
| `tyre.rear_left.load` | `50` | `float32` | `newton` | `fast` | `game_specific` | AC, LMU | Vertical tyre load at the rear-left wheel. |
| `tyre.rear_right.load` | `51` | `float32` | `newton` | `fast` | `game_specific` | AC, LMU | Vertical tyre load at the rear-right wheel. |
| `tyre.front_left.rotation_speed` | `52` | `float32` | `radian_per_second` | `fast` | `game_specific` | ACC, AC, LMU | Rotation speed of the front-left wheel. |
| `tyre.front_right.rotation_speed` | `53` | `float32` | `radian_per_second` | `fast` | `game_specific` | ACC, AC, LMU | Rotation speed of the front-right wheel. |
| `tyre.rear_left.rotation_speed` | `54` | `float32` | `radian_per_second` | `fast` | `game_specific` | ACC, AC, LMU | Rotation speed of the rear-left wheel. |
| `tyre.rear_right.rotation_speed` | `55` | `float32` | `radian_per_second` | `fast` | `game_specific` | ACC, AC, LMU | Rotation speed of the rear-right wheel. |
## Brakes and suspension

| Canonical name | ID | Type | Unit | Rate | Availability | Games | Meaning |
|---|---:|---|---|---|---|---|---|
| `brake.front_left.temperature` | `56` | `float32` | `celsius` | `slow` | `optional` | any | Brake temperature at the front-left wheel, empty while the game reports none. |
| `brake.front_right.temperature` | `57` | `float32` | `celsius` | `slow` | `optional` | any | Brake temperature at the front-right wheel, empty while the game reports none. |
| `brake.rear_left.temperature` | `58` | `float32` | `celsius` | `slow` | `optional` | any | Brake temperature at the rear-left wheel, empty while the game reports none. |
| `brake.rear_right.temperature` | `59` | `float32` | `celsius` | `slow` | `optional` | any | Brake temperature at the rear-right wheel, empty while the game reports none. |
| `brake.front_left.temperature_grade` | `Ge` | `float32` | `normalized` | `slow` | `computed` | any | The front-left brake temperature against the plugin's front or rear brake window, the same for every game (300 to 600 °C unless set): 0.5 at its lower edge, 1 in its middle, 1.5 at its upper edge, linear and held between 0 and 2, 3 a held value from the Lovely Plugin; empty without a reading. |
| `brake.front_right.temperature_grade` | `Gf` | `float32` | `normalized` | `slow` | `computed` | any | The front-right brake temperature against the plugin's front or rear brake window, the same for every game (300 to 600 °C unless set): 0.5 at its lower edge, 1 in its middle, 1.5 at its upper edge, linear and held between 0 and 2, 3 a held value from the Lovely Plugin; empty without a reading. |
| `brake.rear_left.temperature_grade` | `Gg` | `float32` | `normalized` | `slow` | `computed` | any | The rear-left brake temperature against the plugin's front or rear brake window, the same for every game (300 to 600 °C unless set): 0.5 at its lower edge, 1 in its middle, 1.5 at its upper edge, linear and held between 0 and 2, 3 a held value from the Lovely Plugin; empty without a reading. |
| `brake.rear_right.temperature_grade` | `Gh` | `float32` | `normalized` | `slow` | `computed` | any | The rear-right brake temperature against the plugin's front or rear brake window, the same for every game (300 to 600 °C unless set): 0.5 at its lower edge, 1 in its middle, 1.5 at its upper edge, linear and held between 0 and 2, 3 a held value from the Lovely Plugin; empty without a reading. |
| `brake.front_left.pressure` | `5a` | `float32` | `kilopascal` | `fast` | `game_specific` | iRacing | Brake pressure at the front-left wheel. |
| `brake.front_right.pressure` | `5b` | `float32` | `kilopascal` | `fast` | `game_specific` | iRacing | Brake pressure at the front-right wheel. |
| `brake.rear_left.pressure` | `5c` | `float32` | `kilopascal` | `fast` | `game_specific` | iRacing | Brake pressure at the rear-left wheel. |
| `brake.rear_right.pressure` | `5d` | `float32` | `kilopascal` | `fast` | `game_specific` | iRacing | Brake pressure at the rear-right wheel. |
| `suspension.front_left.travel` | `5m` | `float32` | `millimeter` | `fast` | `game_specific` | ACC, AC, iRacing, LMU | Suspension travel at the front-left wheel. |
| `suspension.front_right.travel` | `5n` | `float32` | `millimeter` | `fast` | `game_specific` | ACC, AC, iRacing, LMU | Suspension travel at the front-right wheel. |
| `suspension.rear_left.travel` | `5o` | `float32` | `millimeter` | `fast` | `game_specific` | ACC, AC, iRacing, LMU | Suspension travel at the rear-left wheel. |
| `suspension.rear_right.travel` | `5p` | `float32` | `millimeter` | `fast` | `game_specific` | ACC, AC, iRacing, LMU | Suspension travel at the rear-right wheel. |
| `suspension.front_left.velocity` | `5q` | `float32` | `millimeter_per_second` | `fast` | `game_specific` | iRacing | Suspension velocity at the front-left wheel. |
| `suspension.front_right.velocity` | `5r` | `float32` | `millimeter_per_second` | `fast` | `game_specific` | iRacing | Suspension velocity at the front-right wheel. |
| `suspension.rear_left.velocity` | `5s` | `float32` | `millimeter_per_second` | `fast` | `game_specific` | iRacing | Suspension velocity at the rear-left wheel. |
| `suspension.rear_right.velocity` | `5t` | `float32` | `millimeter_per_second` | `fast` | `game_specific` | iRacing | Suspension velocity at the rear-right wheel. |
| `suspension.front_left.damage` | `5u` | `float32` | `percent` | `slow` | `game_specific` | ACC | Suspension damage at the front-left wheel. |
| `suspension.front_right.damage` | `5v` | `float32` | `percent` | `slow` | `game_specific` | ACC | Suspension damage at the front-right wheel. |
| `suspension.rear_left.damage` | `5w` | `float32` | `percent` | `slow` | `game_specific` | ACC | Suspension damage at the rear-left wheel. |
| `suspension.rear_right.damage` | `5x` | `float32` | `percent` | `slow` | `game_specific` | ACC | Suspension damage at the rear-right wheel. |
## Tyres

| Canonical name | ID | Type | Unit | Rate | Availability | Games | Meaning |
|---|---:|---|---|---|---|---|---|
| `tyre.front_left.pressure_average` | `69` | `float32` | `kilopascal` | `slow` | `computed` | any | Tyre pressure at the front-left wheel averaged over the last laps on track, sampled every three seconds outside the pits. |
| `tyre.front_right.pressure_average` | `6a` | `float32` | `kilopascal` | `slow` | `computed` | any | Tyre pressure at the front-right wheel averaged over the last laps on track, sampled every three seconds outside the pits. |
| `tyre.rear_left.pressure_average` | `6b` | `float32` | `kilopascal` | `slow` | `computed` | any | Tyre pressure at the rear-left wheel averaged over the last laps on track, sampled every three seconds outside the pits. |
| `tyre.rear_right.pressure_average` | `6c` | `float32` | `kilopascal` | `slow` | `computed` | any | Tyre pressure at the rear-right wheel averaged over the last laps on track, sampled every three seconds outside the pits. |
| `tyre.front_left.temperature_average` | `6d` | `float32` | `celsius` | `slow` | `computed` | any | Tyre temperature at the front-left wheel averaged over the last laps on track, sampled every three seconds outside the pits. |
| `tyre.front_right.temperature_average` | `6e` | `float32` | `celsius` | `slow` | `computed` | any | Tyre temperature at the front-right wheel averaged over the last laps on track, sampled every three seconds outside the pits. |
| `tyre.rear_left.temperature_average` | `6f` | `float32` | `celsius` | `slow` | `computed` | any | Tyre temperature at the rear-left wheel averaged over the last laps on track, sampled every three seconds outside the pits. |
| `tyre.rear_right.temperature_average` | `6g` | `float32` | `celsius` | `slow` | `computed` | any | Tyre temperature at the rear-right wheel averaged over the last laps on track, sampled every three seconds outside the pits. |
## Brakes and suspension

| Canonical name | ID | Type | Unit | Rate | Availability | Games | Meaning |
|---|---:|---|---|---|---|---|---|
| `brake.front_left.temperature_average` | `6h` | `float32` | `celsius` | `slow` | `computed` | any | Brake temperature at the front-left wheel averaged over the last laps on track, sampled every three seconds outside the pits. |
| `brake.front_right.temperature_average` | `6i` | `float32` | `celsius` | `slow` | `computed` | any | Brake temperature at the front-right wheel averaged over the last laps on track, sampled every three seconds outside the pits. |
| `brake.rear_left.temperature_average` | `6j` | `float32` | `celsius` | `slow` | `computed` | any | Brake temperature at the rear-left wheel averaged over the last laps on track, sampled every three seconds outside the pits. |
| `brake.rear_right.temperature_average` | `6k` | `float32` | `celsius` | `slow` | `computed` | any | Brake temperature at the rear-right wheel averaged over the last laps on track, sampled every three seconds outside the pits. |
## Tyres

| Canonical name | ID | Type | Unit | Rate | Availability | Games | Meaning |
|---|---:|---|---|---|---|---|---|
| `tyre.front_left.temperature_working` | `6l` | `float32` | `celsius` | `slow` | `computed` | any | Working temperature of the front-left tyre: the middle of the tread where the game reports one, else the temperature it reports for the whole tyre, such as the core in ACC. |
| `tyre.front_right.temperature_working` | `6m` | `float32` | `celsius` | `slow` | `computed` | any | Working temperature of the front-right tyre: the middle of the tread where the game reports one, else the temperature it reports for the whole tyre, such as the core in ACC. |
| `tyre.rear_left.temperature_working` | `6n` | `float32` | `celsius` | `slow` | `computed` | any | Working temperature of the rear-left tyre: the middle of the tread where the game reports one, else the temperature it reports for the whole tyre, such as the core in ACC. |
| `tyre.rear_right.temperature_working` | `6o` | `float32` | `celsius` | `slow` | `computed` | any | Working temperature of the rear-right tyre: the middle of the tread where the game reports one, else the temperature it reports for the whole tyre, such as the core in ACC. |
| `tyre.front_left.temperature_grade` | `Ga` | `float32` | `normalized` | `slow` | `computed` | any | The front-left tyre temperature against the plugin's tyre window, the same for every game (70 to 100 °C unless set; the wet window, 40 to 70 °C, on ACC wet tyres): 0.5 at its lower edge, 1 in its middle, 1.5 at its upper edge, linear and held between 0 and 2, 3 a held value from the Lovely Plugin; empty without a reading. |
| `tyre.front_right.temperature_grade` | `Gb` | `float32` | `normalized` | `slow` | `computed` | any | The front-right tyre temperature against the plugin's tyre window, the same for every game (70 to 100 °C unless set; the wet window, 40 to 70 °C, on ACC wet tyres): 0.5 at its lower edge, 1 in its middle, 1.5 at its upper edge, linear and held between 0 and 2, 3 a held value from the Lovely Plugin; empty without a reading. |
| `tyre.rear_left.temperature_grade` | `Gc` | `float32` | `normalized` | `slow` | `computed` | any | The rear-left tyre temperature against the plugin's tyre window, the same for every game (70 to 100 °C unless set; the wet window, 40 to 70 °C, on ACC wet tyres): 0.5 at its lower edge, 1 in its middle, 1.5 at its upper edge, linear and held between 0 and 2, 3 a held value from the Lovely Plugin; empty without a reading. |
| `tyre.rear_right.temperature_grade` | `Gd` | `float32` | `normalized` | `slow` | `computed` | any | The rear-right tyre temperature against the plugin's tyre window, the same for every game (70 to 100 °C unless set; the wet window, 40 to 70 °C, on ACC wet tyres): 0.5 at its lower edge, 1 in its middle, 1.5 at its upper edge, linear and held between 0 and 2, 3 a held value from the Lovely Plugin; empty without a reading. |
## Brakes and suspension

| Canonical name | ID | Type | Unit | Rate | Availability | Games | Meaning |
|---|---:|---|---|---|---|---|---|
| `brake.front_left.pad_life` | `6p` | `float32` | `percent` | `slow` | `game_specific` | ACC, AC EVO | Brake pad life left at the front-left wheel: 100 when new, 0 when worn through. |
| `brake.front_right.pad_life` | `6q` | `float32` | `percent` | `slow` | `game_specific` | ACC, AC EVO | Brake pad life left at the front-right wheel: 100 when new, 0 when worn through. |
| `brake.rear_left.pad_life` | `6r` | `float32` | `percent` | `slow` | `game_specific` | ACC, AC EVO | Brake pad life left at the rear-left wheel: 100 when new, 0 when worn through. |
| `brake.rear_right.pad_life` | `6s` | `float32` | `percent` | `slow` | `game_specific` | ACC, AC EVO | Brake pad life left at the rear-right wheel: 100 when new, 0 when worn through. |
| `brake.front_left.disc_life` | `6t` | `float32` | `percent` | `slow` | `game_specific` | ACC, AC EVO | Brake disc life left at the front-left wheel: 100 when new, 0 when worn through. |
| `brake.front_right.disc_life` | `6u` | `float32` | `percent` | `slow` | `game_specific` | ACC, AC EVO | Brake disc life left at the front-right wheel: 100 when new, 0 when worn through. |
| `brake.rear_left.disc_life` | `6v` | `float32` | `percent` | `slow` | `game_specific` | ACC, AC EVO | Brake disc life left at the rear-left wheel: 100 when new, 0 when worn through. |
| `brake.rear_right.disc_life` | `6w` | `float32` | `percent` | `slow` | `game_specific` | ACC, AC EVO | Brake disc life left at the rear-right wheel: 100 when new, 0 when worn through. |
## Tyres

| Canonical name | ID | Type | Unit | Rate | Availability | Games | Meaning |
|---|---:|---|---|---|---|---|---|
| `tyre.front_left.slip_state` | `6x` | `uint32` | `position` | `fast` | `game_specific` | ACC, AC, LMU | Whether the front-left wheel locks or spins: 0 neither, 1 locking (the wheel turns more than 20 % slower than the car moves), 2 spinning (more than 20 % faster), from the game's own slip ratio, or in LMU from its wheel speeds; 0 below 10 km/h, empty where the game gives neither. |
| `tyre.front_right.slip_state` | `6y` | `uint32` | `position` | `fast` | `game_specific` | ACC, AC, LMU | Whether the front-right wheel locks or spins: 0 neither, 1 locking (the wheel turns more than 20 % slower than the car moves), 2 spinning (more than 20 % faster), from the game's own slip ratio, or in LMU from its wheel speeds; 0 below 10 km/h, empty where the game gives neither. |
| `tyre.rear_left.slip_state` | `6z` | `uint32` | `position` | `fast` | `game_specific` | ACC, AC, LMU | Whether the rear-left wheel locks or spins: 0 neither, 1 locking (the wheel turns more than 20 % slower than the car moves), 2 spinning (more than 20 % faster), from the game's own slip ratio, or in LMU from its wheel speeds; 0 below 10 km/h, empty where the game gives neither. |
| `tyre.rear_right.slip_state` | `70` | `uint32` | `position` | `fast` | `game_specific` | ACC, AC, LMU | Whether the rear-right wheel locks or spins: 0 neither, 1 locking (the wheel turns more than 20 % slower than the car moves), 2 spinning (more than 20 % faster), from the game's own slip ratio, or in LMU from its wheel speeds; 0 below 10 km/h, empty where the game gives neither. |
| `tyre.front_left.pressure_state` | `Ha` | `uint32` | `position` | `fast` | `computed` | any | How the front-left tyre pressure reads: 0 live, 1 locking under braking, 2 spinning under throttle, 3 a held value from the Lovely Plugin; locking and spinning as the wheel's slip state reports them. |
| `tyre.front_right.pressure_state` | `Hb` | `uint32` | `position` | `fast` | `computed` | any | How the front-right tyre pressure reads: 0 live, 1 locking under braking, 2 spinning under throttle, 3 a held value from the Lovely Plugin; locking and spinning as the wheel's slip state reports them. |
| `tyre.rear_left.pressure_state` | `Hc` | `uint32` | `position` | `fast` | `computed` | any | How the rear-left tyre pressure reads: 0 live, 1 locking under braking, 2 spinning under throttle, 3 a held value from the Lovely Plugin; locking and spinning as the wheel's slip state reports them. |
| `tyre.rear_right.pressure_state` | `Hd` | `uint32` | `position` | `fast` | `computed` | any | How the rear-right tyre pressure reads: 0 live, 1 locking under braking, 2 spinning under throttle, 3 a held value from the Lovely Plugin; locking and spinning as the wheel's slip state reports them. |
