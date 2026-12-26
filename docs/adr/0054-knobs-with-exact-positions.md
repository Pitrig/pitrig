# ADR 0054: The Plugin Presses Game Keys for Knobs With Exact Positions

Status: Accepted.

## Context

A wheel knob with 12 positions sends one input per position. AC EVO and ACC can
set traction control, ABS and the engine map to that position; Le Mans Ultimate
and Assetto Corsa offer only "more" and "less", and no game takes a value from
outside. SimHub can press keys, but not until a value is reached.

## Decision

**The SimHub plugin turns a knob position into a value and presses the game's own
"more" and "less" keys until the telemetry shows it.** It is a feature of its own:
one switch on the Car controls tab, off by default, and off means that no key is
ever sent. It needs no board and touches nothing the plugin sends to one.

**Keys go out only when a person turned a knob, or drives out with "Take the knobs
when you drive out" on**, and only while the car is live and the game's own window
is in front. The plugin never corrects a value changed in the game.

**The telemetry closes the loop.** The first press in a direction, and every press
after a mismatch, is held 50 ms and awaited; the others follow as a series whose
key time tunes itself for each game between 8 and 80 ms and is saved. The step and
the limits of a car are learned from its answers, not listed.

**A thread of its own times the keys**, not SimHub's data update: a release that
came 40 ms late there made Le Mans Ultimate take two presses for one.

**`KnobGames` lists the settings of each game** with the telemetry behind them. A
game that sets a setting to a position itself is offered only what it lacks.

**The plugin writes keys into a game's settings only from a button**, with the game
closed, uses F13 to F24, and keeps the file it found beside it.

## Consequences

A setting needs a value in the telemetry and two keys in the game, so what a car
or a game does not report cannot be offered. Text typed in a game's chat could take
such a key, which F13 to F24 avoid. A new game is one entry in `KnobGames`, and a
reader of its bindings when it should find its keys by itself.
