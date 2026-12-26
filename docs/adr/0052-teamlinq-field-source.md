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
or an empty value counts as no value, so the other source is read; an off
flag is a value, except SimHub's general one in a game the field names no source
of its own for, since SimHub may answer 0 for what it does not read. While SimHub has loaded the Lovely Plugin (its settings tab links
to the plugin's page otherwise), a plugin setting, **Data source**, puts Pitrig or
TeamLINQ first; the stored `TeamLinq` flag keeps its meaning, true for TeamLINQ, and
Pitrig is the default. Every field, mapped or computed, reads the primary source
first and the other only when the primary has no value: nothing, empty text, NaN, a
time of zero or less, the field's own unavailable value, or TeamLINQ's zero or empty
value. Numbers that belong together take one source: the fuel figures follow the
source of the fuel per lap, and the lap estimate, its delta, the delta's status and
the estimate's basis follow the source of the estimate, the session-best estimate
first. A TeamLINQ value goes through the field's unit conversion
like a SimHub one, since TeamLINQ reports in SimHub's units. The board, the link
and the configurator do not change: the choice lives in the plugin, which
already owns where data comes from.

## Consequences

- A board shows the primary source's values and the other source's where the
  primary has none; a dashboard needs no change. Users who had TeamLINQ off get
  TeamLINQ values where Pitrig has none, such as tyre pressures in the pits.
- Adding a listed field is a mapping line.
- ACC keeps its own lap validity, which TeamLINQ reports inverted there (measured 2026-12-03), and its
  own compound name.
- Pitrig reads TeamLINQ live and keeps no copy of Lovely's data; without the
  Lovely Plugin the plugin reads Pitrig's sources only.
