# ADR 0015: Widget Type Descriptors

Status: Accepted; supersedes the fixed widget-type list in ADR 0007

## Context

The dashboard composition named every widget type. Its state structure had a
member per type, creation branched per type, the "is the dashboard empty" test
enumerated types, and the compositing pass sized its array as
`kMaximumTextWidgets + 1` and reached into typed storage to read each widget's
ordering key. Adding a widget type meant editing all of it.

ADR 0011 forbids the usual remedy: "Do not introduce a runtime Service Registry
or global service lookup", and ADR 0012 adds that "the dashboard does not become
a service locator". The sanctioned shape already exists in the repository —
`core/module_manager` holds compile-time descriptors with an enabled flag,
function pointers, and an explicit context, and performs no allocation, RTTI, or
name-based lookup.

## Decision

Describe each widget type with a compile-time `WidgetDescriptor`: its
`WidgetType`, an enabled flag, an explicit context pointer, and the function
pointers `create`, `destroy`, `root_object`, `caption_object`,
`update_instance`, `rebind`, `sync_count`, `wake`, `catch_up` and `follow`. A
bounded `WidgetManager` owns their lifecycle, creating enabled types and
destroying created ones in reverse registration order. It allocates nothing,
uses no RTTI, and performs no name-based lookup.

Widget storage and dependencies stay in the dashboard composition. Each widget
type gets a context structure holding its instances plus the inputs its creation
needs; that structure is the `context` its descriptor carries. Configuration
presence sets the enabled flag, exactly as module descriptors work.

Keep compositing free of widget-type knowledge by carrying the ordering keys in
the screen's `WidgetReference` table: `z_index` ascending, authored array order
breaking ties. The compositing pass asks the manager for a root object by type
and index and sorts; it never inspects a widget's configuration.

This is not a runtime registry. The descriptor table is assembled by the
composition at startup from a fixed set known at compile time.

A widget type earns its place by being a shape the primitives cannot express,
not by being a feature. Delta Time was the counter-example: a reading, three
threshold colours, and a scale filled from the centre. Once a text widget could
compose a signed duration, a rule could colour it, and a bar could fill from a
configured origin, the type was a preset with parser, validation, composition,
and configurator code behind it. It was removed in schema 5 and is authored from
those primitives instead. Apply the same test before adding one: name the pixels
it draws that no existing type can.

## Filling the descriptors

A descriptor's entry points are the same calls for every type that fills them:
`create` binds this type's sources and hands its collection the result,
`destroy` releases it, `root_object` and `caption_object` hand back one
instance's objects, `update_instance` rebuilds one instance, `sync_count` grows
or shrinks the pool, `rebind` binds the sources again, `wake` readies the
timers, `catch_up` renders at once, and `follow` moves the widgets' state to a
relocated configuration. Slots bind nothing and leave the last four empty. What
varies is whether a type draws a bound value or only restyles on one, and what a
few types reach beyond their own storage: images the image registry, the track
map, the table and containers their own state. So the entry points are written
once for every drawn type, as `ValueWidgetOps` over the type's storage struct,
which picks the image, track map, table and container variants from the storage;
slots have their own `SlotWidgetOps`, and both share `WidgetOpsCommon`. The
value-or-restyle split stays a layer below, in `ValueBinder` /
`ConditionBinder`.

What those templates cannot deduce — how many instances of a type a document
holds, where its pool is, which property names it — comes from a
`kWidgetTypeTraits` table emitted by the schema generator beside the `WidgetType`
enum. Anything that must do the same thing for every type walks that table:
composing, comparing two documents instance by instance, warming the fonts a
document needs, and the parser's dispatch into typed storage. The table is
generated rather than hand-kept because a table that disagreed with the schema
would be a silent wrong answer, not a build error.

## Consequences

- Adding a widget type is a schema entry, a widget implementation, and one
  descriptor; the manager, the compositing pass, and the layout are untouched.
- Places that treat all types alike are driven by the generated traits table, so
  they do not have to be found and edited when a type is added.
- Removing one is the same list in reverse, plus a migration: a document that
  named the type has to be rewritten into the primitives that replace it.
- A widget type that fails to create no longer leaves the dashboard half-built:
  already-created types are destroyed in reverse order.
- The ordering rule from ADR 0007 is preserved and now stated in data rather
  than in a branch.
- Per-instance lifecycle goes through the same descriptor: `update_instance`
  rebuilds one instance and `sync_count` extends or shrinks a type's pool, which
  is how a configuration replacement rebuilds only what changed
  ([ADR 0016](0016-runtime-configuration-ownership.md)). Instances still follow
  the document: both run only when one is applied, so a type that would create
  or remove instances from telemetry while the board runs needs another
  decision.
