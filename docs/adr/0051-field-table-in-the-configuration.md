# ADR 0051: Field Table in the Configuration

Status: Accepted. Configuration schema 29: a board accepts only documents of its
own schema, and the configurator converts what an earlier release stored.

## Context

The telemetry catalog was compiled into the firmware: every field's name, type,
wire id and derived rule. Each new field needed a new firmware, a release and
every version mix of the compatibility rule checked again, and every board kept
a slot for all 323 sent fields while the largest dashboard read 127 of them. The
catalog had also grown unevenly: numbers sent as text, one quantity in two
units, a field and its inverse, a text and a code for the same state. Renaming
them would strand the dashboards in the field, on boards as well as in files.

## Decision

**A document carries the fields it reads.** On the board a binding is the
field's wire id, and a `dashboard` or `modules` document that reads telemetry
holds `fields`: one entry per field with its wire id and type, for a derived
field the rule of [ADR 0049](0049-derived-telemetry-fields.md) and its source's
wire id, and, host-only, the name the wire id was released under. The firmware
gives a slot to the union of both tables and eleven system fields it reads itself
(the lap timer, controls, the track map), which keep a permanent slot; it knows
no field names. An `APPLY` keeps a slot only for a field whose definition it
does not change (ADR 0005 gives the rule), and a handle carries a generation, so
a stale one reads unavailable.

**The configurator writes the tables.** Files, templates and the draft keep
names; `toBoardDocument` writes wire ids and the table when a document goes to a
board, and `fromBoardDocument` turns them back into names when one is read.

**Coded fields and units are data too.** A document can hold label sets, the
words a coded field shows as wherever a text or an LED text shows it. A number
transform can follow a units field (`unit`): the field's value picks one of the
catalog's conversions, which the configurator writes as the dashboard's unit
set. Speed, pressure, temperature and fuel travel in one unit each — km/h, kPa,
°C and litres — the plugin converting from SimHub's own setting.
`units.speed`, `units.pressure`, `units.temperature` and `units.volume` carry
SimHub's own choices, so "as in SimHub" is an authored option. `significant`
keeps a number to a digit count as it grows, the plugin's stepped formats on the
board, and `smooth: false` keeps one text source on the value as received.

**The schema is exact.** A document of an earlier schema, or one in the name
form, is refused and kept: the board starts its factory dashboard and erases
nothing. `@PR:STORED:<doc>` reads such a record back, and the configurator
converts it when it connects, after saving the original text in Configs. A
document it cannot convert stays as it is and is named once, and the other ones
are still converted. Update board saves the original text as well before it
restores the converted documents.

**Conversion goes by name, so it can run on every open.** A field whose meaning
changed got a new name or was retired, and the configurator converts the old
names wherever a document binds them: a rename; a text field to its coded twin
and that field's label set; a boolean to a threshold on a number
(`engine.redline_reached` to `engine.shift_percent` at 100); an inverted boolean;
a rescaled quantity, its rules and ranges with it. A retired field goes with the
widget, layer or rule that read it, and the open report names it. A field that
kept its name kept its meaning and the text the plugin sends for it.

**The plugin serves both forms.** It keeps the released catalog frozen beside
the current one. A board whose `@PR:INFO` reports a schema below the first with
tables (`field_tables_schema` in the link profile) is read by its names as
before, and a newer one by its tables' wire ids. The configurator names the
board's schema in its link request (`schema=`); a request without it gets the
released catalog, which is what an earlier configurator expects.

## Consequences

- A new field needs the catalog, the plugin and the configurator, not the
  firmware.
- A board with this firmware shows its factory dashboard until a configurator of
  this release converts what an earlier one stored; an earlier firmware, after a
  rollback to the other slot, refuses converted documents the same way. Nothing
  is erased, and the original text is in Configs.
- A plugin of an earlier release, while SimHub has not restarted, still serves
  every field whose name and wire id it knows through the tables' host-only
  names; new and retyped fields stay empty until SimHub restarts. It sends
  temperatures and fuel in SimHub's units, so a SimHub set to °F or gallons
  shows them as °C or litre numbers until the restart.
- An earlier configurator opens such a board read-only, as for any newer Pitrig.
- Temperatures now travel in °C and fuel in litres. A dashboard written for
  SimHub's °F or gallons shows °C or litres until its author picks "as in
  SimHub", and a rule written in °F or gallons stays as written: by name the
  configurator cannot tell it from one written in °C or litres. Wind speed stays
  in m/s for the same reason: a same-name rescale would repeat on every open.
- Label sets are authored: the conversion adds them where a text field became
  its coded twin, a screen brought in from another dashboard brings its sets,
  and an LED text gets the catalog's words for the field it shows. A text that
  shows a coded field through a label set is not smoothed, since words have no
  in-between.
- A dashboard that smooths numbers now smooths the number texts of fields that
  were text before (rpm, speed, fuel), since those are numbers now.
- Bindings take 4 bytes on the board instead of 40, so each of the two
  `ApplicationConfiguration` copies in external RAM went from 540,940 to 508,784
  bytes with the tables, label sets and unit sets inside that figure.
