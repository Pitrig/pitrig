# ADR 0049: Derived Telemetry Fields

Status: Accepted. A compatible extension of the telemetry catalog: old field
names keep resolving, and the link carries fewer fields.

## Context

The catalog had 347 of its 350 fields, and each field costs a state slot on every
board and a line on the link. Several groups say one thing many times: nine
booleans for the flags beside `session.flag.current`, and 35 fields for the
leader, the cars ahead and behind and the player in the overall and the class
standings. A Standings table and a TeamLINQ source need room the cap does not
leave, and dashboards in the field bind the old names, on boards as well as in
files.

## Decision

**A catalog field can be derived.** Its entry keeps its place, its name, its type
and its wire id, and names another field and a rule instead of a SimHub source:
`{"derived": {"from": "session.flag.bits", "bit": 3}}` reads bit 3 of an integer
as a boolean; `{"derived": {"from": "session.standings.ahead", "column": 5}}`
reads one `|`-separated column of a packed text row, as text or as a number by
its type. A derived field is never sent and holds no slot: the board reads the
field it comes from and works the value out on each read, so its revision is the
source's and anything that redraws on a change keeps doing so; it is unavailable
while the source is, or when the column is empty. Its wire id stays reserved. The
cap counts sent fields.

The rule travels in the document's field table
([ADR 0051](0051-field-table-in-the-configuration.md)): a derived entry names its
source's wire id, which has an entry of its own, so the board works the value out
with no catalog. The configurator lists derived fields with the others, works
their live and preview values out the same way and asks the plugin for the source
field; the plugin subscribes to the source's wire id from the table, and maps a
derived name to its source only for a board that still reads names.

**Flags** become one integer `session.flag.bits` (1 green, 2 yellow, 3 blue,
4 white, 5 red, 6 black, 7 chequered, 8 black and white, 9 black and orange). **The
standings** become eight packed rows — the overall and the class leader, car
ahead, player and car behind — whose columns are the values the old fields sent,
in the same formats.

## Consequences

- Old dashboards, templates and boards keep working with no rewrite: the old
  names resolve on a board with this firmware and in this configurator. The
  starters bind the new fields.
- An older board that receives the new plugin loses the old values, because the
  plugin no longer sends them; an older plugin with a new board leaves the derived
  fields unavailable. Both mixes need the matching release, as the changelog says.
- A flag that one game never sends now reads 0 instead of unavailable, since the
  bits carry all nine at once.
- A packed row holds at most 63 characters, so names and cars are cut short by
  the plugin before they are joined.
