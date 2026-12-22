---
paths:
  - "firmware/**"
---

# Firmware guidance

Layers are strict and one-directional; this is the constraint most changes must
respect:

```text
main → core → { components, services, platform composition }
platform composition → modules / components / services
components → interfaces ← drivers
```

- `core/` contains no hardware-specific and no feature-specific code and reaches
  no LVGL header: the dashboard is opaque to it through
  `dashboard_composition::instance()`, so a widget type change does not
  recompile it.
- `components/` depend on interfaces, never on a concrete driver and never on a
  service; `led` knows nothing of the configuration contract and the `rgb_leds`
  module translates for it.
- `modules/` must not depend on platform code or LVGL and must not touch
  hardware directly. A module may depend on a service — `value_conditions` is a
  service for exactly that (ADR 0030). `rgb_leds` repaints on its own 60 Hz
  task because the event-bus handler runs on the transport read task, and
  blocking it stalls telemetry for the dashboard as well.
- `services/` know no LVGL and no board. `asset_control` is the `SCF1` upload
  engine; `font_asset_control`, `image_asset_control` and `firmware_update` are
  thin per-kind wrappers over it.
- `platform/dashboard/memory` puts **every** LVGL allocation in external RAM
  (ADR 0026).
- `utils/pitrig_config` is the Kconfig surface and the `PITRIG_*` aliases. It
  lives under `utils/` because every layer reads it; under `components/` it gave
  drivers and services a dependency on a component.
- `debug/` exists only to observe the product. Each of its components registers
  empty `SRCS` and `INCLUDE_DIRS` unless `CONFIG_PITRIG_DEBUG`, so a production
  build compiles none of it and cannot compile an unguarded
  `#include "performance.hpp"` either. Requirements on these components stay
  **unconditional**: ESP-IDF resolves requirements in an early pass where
  `CONFIG_*` is not yet known, so the component turns itself off rather than its
  callers. Production code keeps only one-line `#if PITRIG_DEBUG` hooks, and
  `python3 tools/check_debug_isolation.py --check` fails when the number of
  lines they guard changes. A debug build is the product plus observation and must never change
  product behaviour (ADR 0028).

Drivers may depend on drivers where the hardware says so: the Guition board
display drivers require `touch/gt911`, and the `transport/` drivers require
`transport/transport_common`.

Every layer directory is a separate ESP-IDF component. All of them except
`components/` and `main/` are registered in `EXTRA_COMPONENT_DIRS` in
`firmware/CMakeLists.txt` — **adding a new service, module or driver means adding
its path there**, and the P4-vs-S3 branch for board drivers. `components/` and
`main/` are ESP-IDF's default search paths. Public headers live in `include/`, sources in
`src/`. Extension order: a module first, reuse components and services, a
component only for a new hardware capability, a driver only for new hardware;
the core should rarely change.

`tests/configuration_reader` is no component: a CMake project that builds
`services/configuration` for the computer the tests run on, this release's and
the last one's (`configurator/tests/board-reader.test.js`), with `host/`
standing in for `esp_heap_caps.h` and, for `static_mutex`, `freertos/FreeRTOS.h`
and `freertos/semphr.h`, the ESP-IDF headers that service reads, and `sdkconfig.h` written from `sdkconfig.defaults` alone, without a board's
fragment. A reader change that reaches another ESP-IDF header, or a component
outside `services/` and `utils/`, extends it there. The tests build the last
release with the reader its tag carries and hand it what this release writes, so
`FIRMWARE` and `CJSON` stay its CMake inputs, a `board` line takes a new field
only at its end, the `document` line stays as it is, and the answer stays
`schema` and the number, then one line per document: `ok`, `unsupported_schema`
or the error.

`tests/dashboard_composition` is no component either: a CMake project that
builds the components the dashboard needs, and LVGL, for the computer, once per
display board of the CI matrix (`configurator/tests/dashboard-composition.test.js`).
A stand-in `idf_component_register` reads each component's own `CMakeLists.txt`,
`lv_conf.h` and `sdkconfig.h` are written from the board's `defaults`, the
boards' LVGL patch is applied with `apply_patch_stack.cmake`, and `host/` stands
in for FreeRTOS, on threads, and the ESP-IDF headers the dashboard reads.
`compose_dashboard` saves documents, starts as `pitrig.cpp` does and applies a
`dashboard` as `apply_configuration.cpp` does, so a change to either is copied
into `src/board.cpp`; a dashboard change that reaches another ESP-IDF header extends
`host/`.

## Touching startup

The phases are `boot_guard::Phase`: `none → configuration → link → display →
assets → composition → complete`, and the order is the decision (ADR 0025;
`docs/architecture.md` has the why). Consequences to respect:

- `mark_running_image_valid()` fires as soon as the link is up, so rollback
  catches only an image that cannot be talked to.
- Nothing in startup aborts except one case: a link that will not start even
  with the board's factory `protocol` document, which aborts so boot_guard
  counts it. Safe mode never retries and never aborts; a configuration-memory
  reservation that fails logs and stops; `display::initialize()` returns
  `nullptr`, having unwound LVGL and the driver.
- A `SET`/`APPLY`/`RESET` arriving before composition waits on an event bit and
  is answered `busy` after ten seconds; reads and `REBOOT` never wait. One
  `@PR:` command is handled at a time: a second arriving mid-flight is answered
  `busy` on the reader task, except `REBOOT`, which is served there. A `@PR:`
  line past the io bound is answered `malformed` (`busy` while another command is
in flight), not dropped.
- `binary_session::Claim` stays closed until composition, so an upload cannot
  erase a partition startup is still copying out of — `BEGIN`/`INFO`/`CLEAR`
  answer `busy`, under the owning kind's namespace, and do not wait.
- Log silencing happens at the end of startup, not when the link starts.
- The task watchdog (`CONFIG_ESP_TASK_WDT_PANIC`, 10 s, idle checks off)
  watches only tasks that feed it, marked in the task table of
  `docs/architecture.md` "Scheduling"; the render trigger's LVGL-lock probe is
  what catches a wedged LVGL task.
- The boot-failure count is cleared ten seconds after startup ends, not when it
  ends, or a fault just after composition would reset it every time and never
  reach the threshold. `SET`, `RESET` and a committed firmware image clear it
  too.
- Applying `modules` restarts `rgb_leds`, and the controls when their plan
  changed; applying `dashboard` restarts the lap timer only when the document
  starts or stops using it, and the controls when the dashboard was rebuilt or
  their plan changed. These rules live in `module_composition`
  (`apply_modules`, `before_dashboard`, `after_dashboard`), not in the core. A
  module task is created on its first start and kept; a failed start reverts
  the apply (`invalid_hardware` for `modules`, `invalid_dashboard` for
  `dashboard`).

## Boards

The JC1060P470C's display driver lists two panels in `panel_variants.c`: 0 is
the original, 1 Guition's New_Panel. Startup reads the board record of ADR 0048
(panel variants) before the configuration loads, because the colour profile
belongs to the panel, and the screen check writes it from the LVGL task, which
is safe only while that task's stack stays in internal RAM
(`ESP_LVGL_PORT_INIT_CONFIG`).

The DevKitC-1 has **no display** and no lamp of its own:
`BoardDefinition::display` and `BoardDefinition::input` are null, a `dashboard`
document naming any screen is rejected rather than ignored, and it drives four
configurable LED outputs like every other board. Each board has exactly one link;
`transport/usb_cdc` owns the whole native USB device — a composite CDC serial
port and an HID gamepad, selected by `CONFIG_TINYUSB_HID_COUNT` (set on the
T-Display-S3, the JC1060P470C and the DevKitC-1). Only with
`CONFIG_PITRIG_USB_SERIAL_JTAG_FALLBACK`, off in released images, is the
JC1060P470C's link `UsbFallbackTransport`: native USB, unless the
USB-Serial-JTAG port has a host and native USB does not enumerate within two
seconds of start — then `transport/usb_serial_jtag`, in the same storage slot,
because the P4 has almost no internal RAM to spare (ADR 0029); SimHub's port scan
would park such a board in download mode, so the plugin keeps the scan off every
Pitrig port through SimHub's `CanBeScanned` hook. Without the option `transport/usb_serial_jtag` registers no sources. `led/ws2812_rmt`
drives one RMT channel per output, which is why four outputs is the ceiling on
both chips.

## Vendored patches

The `esp_lvgl_port` patches are a **stack**: thirteen files under
`firmware/patches/`, one concern each, applied in the order
`cmake/apply_esp_lvgl_port_dsi_patch.cmake` lists them. One further patch
there, `lvgl-9.6.0-ppa-small-fill-threshold.patch`, patches LVGL itself and is
applied by `cmake/apply_lvgl_ppa_patch.cmake` for `esp32p4` only, which also
refuses any LVGL but 9.6.0. A second, `lvgl-9.6.0-sw-round-shapes.patch`, is
applied for every target by `cmake/apply_lvgl_sw_patch.cmake`: on RGB565 it
draws circle and ring rows straight into the buffer and skips masks an area
cannot need, every pixel the same as before — ADR 0026 names the LVGL habit an
edit must keep. It touches
only the renderer's fill, border, arc and mask files, so it and the PPA patch
are checked independently on the one LVGL tree all boards share; on the
size-optimised S3 builds the same file compiles ten hot renderer sources with
`-O2` (ADR 0026). `cmake/apply_patch_stack.cmake` checks the whole stack —
forward, else reverse — in a temporary git index, and
a vendored tree matching neither end fails configure. `managed_components/` is
gitignored, so an edit to the vendored source is written back into the layer it
belongs to, with no comments, before the next configure. A clean checkout needs
`reconfigure` twice before `build`, because the first configure records the
unpatched port's requirements and the P4 build then fails on `esp_cache.h`.
The temporary index needs a git repository: a tree exported without `.git`
fails the check as "matching neither", so a scratch copy runs `git init` first.
Every registry component, the ones another component pulls in included, is
pinned exactly in the `idf_component.yml` that needs it, because re-solving a
lock after any manifest edit otherwise moves them to their newest revision
(ADR 0042).
The stack is applied for **every** target, not only the P4, because the
`dsi-full-strips` patch is what declares `full_strips`, and `components/display`
sets that flag on every board. Keep S3 and P4 builds sequential: an S3
configure re-resolves `managed_components` and removes the P4-only components
from under a running P4 configure.
`esp-idf-6.0.2-usb-serial-jtag-rx-backpressure.patch` patches ESP-IDF's own
USB-Serial-JTAG driver. Every P4 build takes the driver from
`drivers/transport/esp_driver_usb_serial_jtag`, which overrides the IDF
component with IDF's own sources and refuses any ESP-IDF but 6.0.2; only a
jtag-fallback build has `cmake/apply_usb_serial_jtag_patch.cmake` copy
`usb_serial_jtag.c` into the build directory on each configure and patch it
there (`DIRECTORY`), so its build directory must be inside the repository.

## Measuring a change

A change that can move frame cost is run on the bench of
`docs/performance-baselines.md` and compared with the board's newest entry
there; a slower document is explained before the change lands, and a faster
board gets a new entry.

LVGL is linked after the application's code, so any change to Pitrig code moves
it in flash: on the ESP32-P4 an every-field stress feed renders up to 4 % apart
between builds of the same code, while a race-like feed does not move. Before
blaming a change for such a shift, rebuild it with a scratch-only block of `nop`s
in `core/` that puts LVGL exactly 32 KB after its old address, the same cache
position. A feed must change what is shown every tick, on a fixed time grid:
`engine.rpm`, `vehicle.speed` and `transmission.gear_number` among others. `python3 tools/check_memory_budget.py
<build-dir>`, in the ESP-IDF environment, checks static memory against
`tools/memory_budget.json`.

## Conventions

Static allocation, `constexpr`, bounded fixed-size structures; no heap churn in
periodic paths, no blocking work outside dedicated FreeRTOS tasks, and no
global mutable state beyond the list under "Architectural Rules" in
`docs/architecture.md`; a new one joins that list. A new task, lock or event-bus handler follows the table and the
rules in `docs/architecture.md` "Scheduling" (cores, priorities, lock order,
handlers that never unsubscribe), and a lock is a `sync::StaticMutex`, not a
`std::mutex`. There is no central application scheduler: FreeRTOS tasks for
blocking work, LVGL timers for rendering, event-bus callbacks for short module
updates. Two things that look like comments are not: the `# CONFIG_X is not set`
lines in `sdkconfig.defaults*` are kconfiglib directives, and the SPDX headers on
the vendored `drivers/guition_jc1060p470c/src/panel.c` and `panel_variants.c` are
attribution.
