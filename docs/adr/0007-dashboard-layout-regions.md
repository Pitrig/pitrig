# ADR 0007: Dashboard Layout Regions

Status: Accepted; supersedes the original region-based decision. The
single-coordinate-space rule is superseded by ADR 0014 and the fixed widget-type
list by ADR 0015. The explicit composition primitive reserved here for shared
visual grouping is taken up by ADR 0021, which makes geometry relative inside a
group; absolute placement outside one, and z_index ordering, remain in force.

## Context

The original dashboard model introduced shared layout regions, anchors, and
offsets so several widgets could be positioned relative to a common LVGL
parent. That model predates the desktop configurator.

The configurator uses a direct-manipulation display canvas. Persisting both
region-relative placement and editor geometry creates two competing coordinate
systems, requires hidden profile expansion, and prevents a configuration from
being sparse and self-explanatory.

## Decision

Remove dashboard regions from the persisted configuration and runtime
composition. Do not persist region identifiers, anchors, or anchor-relative
offsets.

Every configured widget uses literal `x`, `y`, `width`, and `height` values in
the coordinate space of what holds it: its screen, sized by the logical display
the immutable board descriptor reports (ADR 0014), or a container shape or slot
page, whose box it is placed inside (ADR 0021). Each screen may define one
opaque `background_color`; when it is absent the screen remains black.

Each widget may define a signed 16-bit `z_index`; larger values render above
smaller values. The default is zero. Equal values retain stable authored order.
The configurator preview uses the same ordering rule as LVGL. Widget presence in
the sparse configuration controls whether a widget is created.

Value bindings remain bounded canonical telemetry fields. A binder resolves and
type-checks bindings and modifier pipelines when the dashboard is composed or
rebuilt ([ADR 0016](0016-runtime-configuration-ownership.md)), before LVGL
objects are created; periodic update paths keep using only bound read callbacks.

## Consequences

- The configurator and firmware use one coordinate system.
- Selecting empty canvas space edits the dashboard screen background rather
  than a second synthetic layout object.
- Overlapping widgets have deterministic ordering without introducing nested
  layout containers or an unbounded scene graph.
- An empty widget collection produces an empty display.
- Runtime composition no longer creates region panels or performs region
  lookup, clipping, padding, or anchor resolution.
- Shared visual grouping must be represented by an explicit widget or another
  future composition primitive, not by an implicit layout container.
- Invalid bounds or telemetry bindings still fail validation before widget
  creation.
