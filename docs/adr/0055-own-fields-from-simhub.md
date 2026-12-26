# ADR 0055: Own Fields From SimHub

Status: Accepted. Extends [ADR 0051](0051-field-table-in-the-configuration.md):
the catalog is no longer the only source of fields.

## Context

A lamp or a widget could show only what the telemetry catalog names. SimHub knows
far more, from other plugins and from each game's raw data, and its users write
NCalc and JavaScript formulas over it. Every such value needed a release.

## Decision

**An author makes a field out of a SimHub property or a formula.** The
definition, an entry of `own_fields`, says where the value comes from; any layer,
rule or widget then reads the field like one of the catalog's.

**SimHub evaluates it, not Pitrig.** The plugin hands a formula to SimHub's own
engine, so it means what it means in a SimHub dashboard, and the board gets a
finished value. The firmware still holds no interpreter and never reads a
definition: `own_fields` is host-only.

**The id carries the type.** It is the wire id too: `n`, `i`, `b` or `t` for a
number, a whole number, on or off and text, then one more character. The catalog
never uses those ids. A file, a template and the draft bind `own.<id>`, so
whatever reads a binding knows its type without the definitions.

**The definitions stand in the `modules` document**, the one the plugin reads
from every board, with or without a display. A file or a template that carries
only a dashboard carries the definitions that dashboard reads, and adopting one
gives an id that is already taken a new number.

**While the configurator holds the board it sends the definitions itself**, those
of the draft, and gets back the values and what is wrong with a formula. The
plugin takes formulas from a board on its own port and from a configurator on the
same computer; one on another computer may only name properties. SimHub's file and
network functions stay off.

## Consequences

- A formula of a downloaded template runs in SimHub on the reader's computer, as
  the formulas of a SimHub dashboard do; the open report lists the fields a file
  brings.
- SimHub's engine is not a public interface and its methods changed between
  versions, so the plugin looks them up when it reads the first formula. Without
  them, or without the switch that keeps file and network functions off,
  properties still work and a formula's field stays empty, with the reason in the
  configurator.
- An earlier firmware refuses a document with `own_fields` and the configurator
  offers the update; an earlier configurator calls it newer; an earlier plugin
  leaves the fields empty.
- Two boards may give one id to different fields: a definition belongs to its
  board. For the same reason the draft's changed definition is asked for under a
  free id while a board runs the older one, so the board never shows its value,
  and not at all while the configurator cannot tell what the board runs.
