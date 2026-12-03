# ADR 0052: TeamLINQ as a Second Field Source

Status: Accepted.

## Context

Lovely dashboards read the Lovely Plugin's TeamLINQ properties
(`LovelyPlugin.TeamLINQ.*`), which give some values SimHub does not: a lap
estimate and live delta from the start of a session, tyre pressures and
temperatures while the car sits in the garage, and a fuel average over clean
laps. Constantinos Demetriadis allowed Pitrig to read that data. Copying his
per-game mapping into Pitrig would duplicate his work and drift from it.

## Decision

A field's SimHub mapping can list `teamlinq` sources: TeamLINQ properties, each
tried in order. A source can set a scale, a `values` table, `only` the games it
serves, a `speed_unit` it needs, and `signed` for values below zero. A zero number
or an empty value counts as no value, so the field keeps its own source; an off
flag is a value. A plugin setting, off by default and
offered only while SimHub has loaded the Lovely Plugin (its settings tab links
to the plugin's page otherwise), makes the plugin read them first; the first one
that holds a value the field can show wins, and the field falls back to its own
source when none does. A TeamLINQ value goes through the field's unit conversion
like a SimHub one, since TeamLINQ reports in SimHub's units. The board, the link
and the configurator do not change: the choice lives in the plugin, which
already owns where data comes from.

## Consequences

- With the setting on, a board shows Lovely's values where TeamLINQ has them and
  SimHub's elsewhere; a dashboard needs no change.
- Fields that list sources use TeamLINQ, and so do computed fields that must agree with them, such as
  the delta and its status; adding a listed field is a mapping line.
- ACC keeps its own lap validity, which TeamLINQ reports inverted there (measured 2026-12-03), and its
  own compound name.
- Pitrig reads TeamLINQ live and keeps no copy of Lovely's data; without the
  Lovely Plugin the setting changes nothing.
