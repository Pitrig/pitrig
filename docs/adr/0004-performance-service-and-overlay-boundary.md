# ADR 0004: Performance Service and Overlay Boundary

Status: Accepted. Amended by
[ADR 0028](0028-debug-build-and-debug-application-boundary.md): the service,
the overlays and the collector now live in `firmware/debug/`, which a production
build registers as empty components, and the boundary this ADR draws is a build
boundary as well as a dependency one. Also amended by
[ADR 0027](0027-partial-render-buffers-and-unsynchronized-scan-out.md): what a
debug build draws over the dashboard is now the `PITRIG_DEBUG_OVERLAY` Kconfig
choice — the full panel this ADR describes, an FPS-only chip that LVGL can draw
without touching the widgets beneath it, or nothing. The service/overlay
boundary is unchanged and both views stay behind it.

## Context

Pitrig needs runtime diagnostics for CPU, rendering, display transfer, and memory
without coupling shared infrastructure to LVGL or a particular dashboard.

## Decision

Collect and aggregate runtime metrics in the `firmware/debug/performance`
component. The `firmware/debug/instrumentation` component turns the display's
LVGL frame, render, and flush events into generic service calls. The service
does not depend on LVGL, the dashboard, modules, widgets, or hardware drivers.

Render the latest immutable statistics snapshot in an overlay widget of the
`firmware/debug/overlays` component. The performance service, display
instrumentation, and overlays are built together only when the compile-time
`CONFIG_PITRIG_DEBUG` Kconfig option is enabled; otherwise each component
registers with empty `SRCS` and `INCLUDE_DIRS`. Production and debug IDE tasks
select this option through checked-in defaults profiles.

The dashboard composition owns the overlay view instance, including its LVGL
label, timer, transport observer, and rate-counter state. The overlay does not
use namespace-global presentation state.

The collector is the single debug-only process-wide instrumentation sink.
Rendering, transport, and control callbacks publish measurements through its
small namespace API so production objects do not acquire a performance-service
dependency in their constructors. This exception contains metrics only; module,
configuration, transport, and presentation state remain instance-owned.

## Consequences

- Production builds do not compile the diagnostic objects.
- UI changes cannot alter how metrics are measured.
- The display component holds only a one-line hook into the debug
  instrumentation, which owns the LVGL-to-service event adaptation.
- Debug-only integration points are removed by the preprocessor. Feature
  selection remains centralized in checked-in Kconfig defaults and does not
  require editing source headers or passing ad-hoc CMake definitions.
- Accurate per-core CPU load requires FreeRTOS runtime statistics.
