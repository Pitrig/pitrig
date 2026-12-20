# ADR 0050: Table Widget

Status: Accepted. A compatible extension of the configuration contract — the
`table` widget type, no schema version change — and eleven catalog fields.

## Context

A standings table is eleven rows of five or six columns. As text widgets it is
55 to 66 texts of the 240 a dashboard holds and a field a cell, which the
catalog cannot give even after [ADR 0049](0049-derived-telemetry-fields.md)
freed 38 fields. A standings page also colours a row's class pill by its
class and marks the player's row.

## Decision

**A `table` widget draws rows from packed text fields.** It names up to twelve
row bindings, each a `|`-separated row as in ADR 0049, and up to eight columns:
which cell of the row, its x and width inside the row, its alignment, font and
colour, and optionally a background painted by the row's class (the class
index cell picks `class_1_color` … `class_4_color`). `row_height_px` and
`row_gap_px` place the rows; a row whose field is empty draws nothing.
`player_cell` names the cell that holds `1` for the player's row, which then
takes `player_row_color` behind it and `player_text_color` for its text.
A column may also name a `state_cell` whose 0, 1 or 2 picks its text colour
from `state_0_color` … `state_2_color`, ahead of the player's text colour.

The SimHub plugin sends `session.standings.table_1` … `table_11`: the overall
leader, then ten cars around the player so the player sits on the sixth row
once past sixth place. Each row holds the
position, the class, the class index, the name, the gap to the leader, the last
and the best lap, the player mark, and the last and the best lap's state (0 none,
1 set, 2 as fast as the session's best lap) that a column can colour them by.

## Consequences

- A table costs one widget of its own pool and no texts: besides its frame it
  has one body object, created with the dashboard, which draws every cell with
  `lv_draw_label`; a row whose revision moves invalidates only its own area.
- The board does not sort: what a row shows is the plugin's choice, so another
  table (relative, class) is another set of fields, not a firmware change.
- Names and cars are cut short so a row stays within 63 characters.
