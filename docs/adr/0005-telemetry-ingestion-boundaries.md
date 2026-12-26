# ADR 0005: Telemetry Ingestion Boundaries

Status: Accepted. Amended by
[ADR 0051](0051-field-table-in-the-configuration.md): the firmware knows wire
ids and the field tables the documents carry, not field names.

## Context

Pitrig needs to receive telemetry from SimHub over a board-appropriate
transport while remaining independent from both that protocol and transport.
Future sources may use a Companion protocol and UDP. Widgets and modules need
stable, typed access without depending on SimHub identifiers or performing
field-name searches in periodic paths.

## Decision

Use the following ingestion and consumption boundaries:

```text
Transport -> Protocol -> TelemetryProvider -> TelemetryState
                        TelemetryRegistry
                                |
             binding to handles at startup and on APPLY
                                |
                     Modules and platform widgets
```

The checked-in `telemetry/telemetry_catalog.json` manifest is the source of
truth for field names, value types and wire ids. The plugin's field table, the
configurator's data, the documentation and the firmware's eleven system fields are
generated from it and must agree with it. The catalog contains 337 fields and
allows at most 350. Generic SimHub property mappings live in the separate
source-specific `telemetry/simhub_generic_mappings.json` manifest.

The firmware knows no field names. Its telemetry registry is built from the
field tables the stored `dashboard` and `modules` documents carry: each entry
gives a wire id a runtime slot and a value type. The eleven system fields the
firmware reads itself keep a permanent slot, so the registry holds at most 331
slots: 320 for the documents' tables and the eleven system fields.

Resolving a wire id returns a handle containing the slot, the type and a
generation. Handles are never persisted. An `APPLY` keeps the slot of every
field the old and the new tables define the same way: the same type and, for a
derived field, the same rule, argument and source. A derived field keeps its
slot only while its source keeps its own. Any other field takes a slot with a
new generation, so a stale handle reads unavailable. Supported value types are
bounded source text, unsigned and signed 32-bit integers, 32-bit floating point,
and boolean.

Transports deliver raw bytes and know no telemetry semantics. A protocol
resolves the wire id of each line it receives, a binary search of the published
table, then decodes raw data into one-field typed `TelemetryUpdate` values. It does not know the
state service or Event Bus.

`TelemetryProvider` commits updates through the telemetry state service and
publishes a `TelemetryUpdated` event containing the changed handle and
revision. An unavailable update invalidates only that slot.

The state service is the only owner of mutable canonical values. Storage is one
array indexed by handle, allocated in external RAM at startup so that a growing
catalog takes no internal RAM from the display; until it is attached every read
is unavailable and every update is dropped. Each slot retains availability, typed value,
bounded source text and revision. Beside the slots the service keeps one
arrival timestamp, stamped on every update it accepts whether or not the value
changed; that is what the lap timer's staleness timeout and the LED
`telemetry_idle` gate read, and it is why neither of them subscribes to an
event. A per-slot last-change timestamp exists only under `PITRIG_DEBUG`, for
the value-latency counter. Consumers read only
the handles they own instead of copying a complete global snapshot. A slot is a
seqlock: reads — every widget, every render pass — take no lock and never wait
for a writer; writers, the transport tasks, serialise among themselves and
bump the slot's sequence around each change, so a reader that raced a change
simply copies again.

Modules receive typed handles from composition, at startup or on an `APPLY`.
Widget binding resolves the configured wire ids to handles before creating LVGL
objects. Widgets store handles and never know source identifiers, SimHub, or
field names.

## Consequences

- Transports and protocols remain replaceable independently.
- Adding a new source requires identifier-to-canonical-handle bindings, not
  changes to widgets or domain modules.
- Binding and type validation happen when a document is applied. The update
  path's only lookup is the protocol resolving a line's wire id: the eleven system
  keys, then a binary search of at most 320 entries.
- Update and rendering paths use fixed storage without runtime allocation.
- The catalog grows without a firmware release. A board gives slots to at
  most 320 fields of its documents; changing that bound requires an intentional
  RAM-budget review.
- Catalog edits are generated and validated with
  `python3 -m tools.codegen.telemetry_catalog --check`.
- Events are not limited by a 32-bit field mask.
- Generic widgets can retain bounded source text or apply a compatible typed
  transform while modules consume numeric canonical values.
- Multi-field coherent reads would require an explicit read transaction if a
  future module needs them; the current modules consume one handle each.
