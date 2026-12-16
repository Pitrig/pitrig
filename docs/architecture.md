# Pitrig Architecture

## Overview

Pitrig is a modular firmware platform for building sim racing hardware using ESP32.

The architecture is designed around a small, hardware-independent firmware core, reusable components and modules, and interchangeable hardware drivers.

The primary goal is long-term maintainability, modularity, and extensibility. Every architectural decision should make the platform easier to extend without modifying existing components.

---

# Core Principles

Components expose hardware capabilities, modules implement user-visible
functionality, services provide shared infrastructure, drivers implement access
to specific hardware, and the core coordinates them. Adding or removing an
implementation must not touch unrelated layers, and the core never depends on
specific hardware: displays, LEDs, touch panels and future peripherals are
reached through components and their interfaces, and a board declares which of
them it has and which GPIOs it leaves free for the ones it does not.

Configuration determines the enabled modules, the communication settings, the
configurable hardware devices and the layouts. Immutable board identity
determines what is physically built into the board; user configuration must
match that identity and cannot change it, and the list of additional hardware
may be empty. The general principles behind this are in AGENTS.md.

---

# High-Level Architecture

```
                    +-------------------------+
                    |     SimHub / PC App     |
                    +------------+------------+
                                 |
                       Communication Layer
                                 |
+----------------------------------------------------------------+
|                         Firmware Core                          |
|----------------------------------------------------------------|
| Startup                                                        |
| Configuration                                                  |
| Scheduling Ownership                                           |
| Event System                                                   |
| Static Service Composition                                     |
| Bounded Module Manager                                         |
+----------------------------------------------------------------+
              |                    |                     |
              |                    |                     |
       +------+-----+       +------+-----+       +-------+-----+
       |  Modules   +------>| Components |       |  Services   |
       +------------+       +------+-----+       +-------------+
                                   |
                              Interfaces
                                   |
                    +--------------+--------------+
                    |                             |
               Display Drivers               Input Drivers
                    |                             |
              T-Display-S3...                  GT911 touch
```

---

# Firmware Layout

The firmware source is organized by architectural responsibility.

```text
firmware/
├── core/          Firmware startup, orchestration and module lifecycle
├── components/    Reusable hardware capabilities
├── interfaces/    Contracts implemented by drivers
├── drivers/       Hardware-specific implementations
├── modules/       User-visible functionality
├── services/      Shared infrastructure
├── platform/      Platform-specific support
├── utils/         Generic utilities
├── main/          ESP-IDF application entry point
├── tests/         The configuration code built for the computer, for the tests
├── cmake/         Build helpers that apply the pinned vendor patches
└── patches/       Version-pinned patches to managed components
```

Each implementation is registered as an ESP-IDF component when it needs independent dependencies or public include paths.

Public headers are stored directly under an implementation's `include/` directory. Implementation files are stored under `src/`.

What each directory holds:

- `core/` — `application.hpp` (what the root owns), `apply_configuration.cpp`
  (the replacement transaction of ADR 0016), `pitrig.cpp` (the startup phases),
  `pitrig_boot.cpp` (the configuration-memory reservation, the stored-document
  load and its report, and opening the asset storages) and `module_manager`
  (compile-time descriptors with function pointers and explicit contexts; no
  allocation, no name lookup). It reaches no LVGL header and no `esp_lcd` header:
  the dashboard is opaque to it through `dashboard_composition::instance()`, the
  display through `display::Handle`.
- `interfaces/` — `display_driver`, `input_driver`, `led_driver` and `transport`, one
  component each, so a user takes only the ESP-IDF parts its contract needs. The
  `esp_lcd` types live in `display_driver_configuration.hpp` and
  `input_driver_configuration.hpp`, which only drivers and the components read.
- `components/` — `display`, `input`, `keys`, `led`. They depend on interfaces, never on
  a concrete driver and never on a service, so `led` knows nothing of the
  configuration contract and the module translates for it. `input` takes the
  display's handle from `display`.
- `drivers/` — `t_display_s3`, `guition_esp32_4848s040`, `guition_jc1060p470c`,
  `touch/gt911`, `transport/uart`, `transport/usb_cdc` (the whole native USB
  device: a composite CDC serial port and an HID gamepad, ADR 0029),
  `transport/usb_serial_jtag` (an opt-in P4 fallback link, ADR 0029) with
  `transport/esp_driver_usb_serial_jtag` (ESP-IDF's driver under it, patched for that link),
  `transport/transport_common` (the read counters every link shares and the
  console-port log silencing) and `led/ws2812_rmt`, which drives one RMT
  transmit channel per output — why four outputs is the ceiling on both chips.
- `modules/` — `controls`, `lap_timer`, `rgb_leds`.
- `services/` — `asset_control` (the `SCF1` upload engine) with
  `font_asset_control`, `image_asset_control` and `firmware_update` as thin
  per-kind wrappers, `asset_package`, `asset_storage`, `binary_session`,
  `boot_guard`, `configuration`, `configuration_contract`,
  `configuration_control`, `control_protocol` — the generated `@PR:` and `@PT:`
  prefixes every program reads (ADR 0044) — `event_bus`, `font_assets`,
  `font_contract`, `image_assets`, `image_contract`, `logger`, `telemetry` with
  `telemetry/protocols/simhub`, `track_map` — the outline the plugin streams,
  assembled from its pieces (ADR 0043) — `value_conditions` — the LVGL-free rule
  resolver, a service so that a module may depend on it (ADR 0030) — and
  `value_smoothing`, the per-field followers of ADR 0033.
- `platform/` — `board_registry`, `communication`, `dashboard` (LVGL `widgets`
  over a shared `frame`, plus `conditions`, `fonts`, `images`, `layout`,
  `navigation`, `slots`, `value_text`, `memory` — the allocator that puts every
  LVGL allocation in external RAM — `utilities` and the embedded boot-splash
  `assets`), `dashboard_composition`, `display_color` — a driver's measured
  colour profile applied to dashboard colours and images as they load (ADR 0047) —
  `module_composition`, `nvs_config_storage`, `partition_asset_storage`,
  `telemetry_transport`, `external_memory`.
- `utils/` — `binary`, `pitrig_config` (the Kconfig surface and the `PITRIG_*`
  feature aliases, here because every layer reads it), `static_mutex` (the static
  FreeRTOS mutex services and modules lock with), `transformers/number_transform`,
  `transformers/text_writer`, `transformers/time_transform`.
- `debug/` — `performance`, `diagnostics_command`, `overlays`, `instrumentation`;
  each registers empty `SRCS` and `INCLUDE_DIRS` unless `CONFIG_PITRIG_DEBUG`,
  so a production build compiles none of it (ADR 0028).

The dependency direction is:

```text
main
  |
  v
core ----> components
  |----> services
  `----> platform composition

platform composition ----> core/module_manager
platform composition ----> modules
platform composition ----> components
platform composition ----> services
board registry -----------> drivers
transport composition ----> transport drivers
modules ------------------> services and components
modules ------------------> interfaces   (rgb_leds: the LED chip type only)
components ---------------> interfaces <--------------- drivers
components / drivers -----> services   (diagnostics instrumentation only)
services -----------------> interfaces (transport-facing control services)
```

Dependencies must not point from interfaces or components to a concrete hardware driver.

The last two edges are narrow and deliberate. The display component and the
transport drivers depend on `debug/instrumentation` so they can report frame and
transport instrumentation; that component lives in `firmware/debug/` and
registers with no sources and no include directories unless
`CONFIG_PITRIG_DEBUG`, so the dependency compiles away entirely (ADR 0028). The
control services that answer over the serial link — configuration control, the
shared asset upload engine, and the font and image asset controls over it —
depend on the `transport` interface because they answer over it; they depend on
no concrete driver. The debug-only performance
overlay reads transport counters and so gives the dashboard the same interface
edge.

Logging follows the layer boundary: drivers log through ESP-IDF's `ESP_LOGx`
directly, and everything above the driver layer goes through the logger service
(ADR 0001), whose backend is selected at compile time.

---

# Firmware Core

The firmware core is the static application composition root. It owns
firmware-lifetime platform adapters and services and coordinates startup
through explicit references. Concrete display and telemetry transport
selection stays in platform composition. Pitrig does not use a runtime
Service Registry or service locator.

What the core owns by value stops at types it can see without LVGL. The
dashboard is the exception it makes: `dashboard_composition` declares
`Dashboard` and keeps its storage — the widget pools, the LVGL object arrays,
the controllers over them — in an internal header. The core holds no member for
it and takes it from `dashboard_composition::instance()`. It is statically
allocated exactly as everything else the root owns; it simply lives in the
component that knows its type, so the core neither links against LVGL nor
recompiles when a widget type changes. It is also the one static the firmware
places in external RAM: the widget-state pools, whose per-frame working set is
a few kilobytes, kept out of the internal RAM the draw buffers need. Only the render trigger's task stack and control
block, which FreeRTOS requires internal, sit beside it in internal `.bss`.

The LVGL heap is there too — every object, style, font cache and label string
LVGL allocates comes from external RAM
([ADR 0026](adr/0026-ui-memory-in-external-ram.md)) — so free internal RAM does
not move with what is composed, and how many widgets and font sizes a dashboard
may hold is a question about frame time rather than about memory.

Responsibilities include:

- startup
- initialization
- configuration loading
- bounded module lifecycle
- scheduling ownership
- communication
- shared services
- event dispatching

The firmware core must not contain feature-specific logic.

## Startup order

The phases run in this order, and the order is the decision
([ADR 0025](adr/0025-startup-order-and-safe-mode.md)):

```text
boot guard → configuration → link + control protocol → display → assets →
composition → complete
```

The names are the `boot_guard::Phase` enum, and are what `INFO` reports as
`last_phase`. The serial link comes up before the display and before anything
is composed, so everything a board can be repaired with sits ahead of everything
a board can be broken by; only the configuration stays ahead of it, because the
`protocol` document chooses the port, the pins and the baud rate. Starting a link
waits for no host. A link that will not start is retried once with the board's
own `protocol` document, and a board that still has none aborts, so `boot_guard`
counts the attempt and safe mode eventually takes over; safe mode itself neither
retries nor aborts. A crashed task is a panic that resets the chip, so a fault
is contained on the boot after it: `boot_guard` counts crashes and watchdog resets in RTC
memory, and three in a row put the next boot on the recovery surface — the
transport, the `@PR:` control protocol and firmware upload, nothing else — until
a host writes or erases a document. The task watchdog resets rather than prints
and watches only the tasks that feed it, marked in the task table under
[Scheduling](#scheduling).

A board whose display is sold with more than one panel picks it before the
configuration loads, because the colour profile belongs to the panel. With no
panel confirmed, the board lays a screen check over the dashboard after
composition and restarts into the next panel until one is held or ten tries
end, waiting while a host writes or uploads (ADR 0048, panel variants). A second
board record turns the picture 180°; the display and touch drivers apply it as
they start.

The bounded Module Manager stores compile-time descriptors with function
pointers and explicit contexts; a module composition registers the available
implementations, configuration selects which are enabled, and a separate
dashboard composition owns the LVGL views and binds them to module and
telemetry readers. The manager performs no allocation or name-based lookup.
The core hands the module composition what the modules use once, as
`module_composition::Services`, and holds no rule about any one module: an
apply calls `apply_modules`, or `before_dashboard` and `after_dashboard` around
the dashboard's rebuild, and those decide what restarts;
`dashboard_composition::rebinds_all` decides whether the dashboard rebuilds.

---

# Components

Components expose reusable hardware capabilities to the core and modules.

Three exist:

- Display
- Touch Input
- LED

Buttons and encoders are still owed. The LED driver owns the bytes it sends, one
buffer per open output that it sizes and places for its channel. The LED component
owns the lamp buffer, the
colour order each chip family reads, the gamma table, the brightness scaling and
the current clamp, the mapping from a matrix cell to its place in the chain, and
the four compiled bitmap faces a matrix draws text with. Gamma and brightness are
computed in 16 bits, and while the picture moves, the fraction the 8-bit wire cannot
carry is dithered across frames above its eighth step; below it a lamp holds the
nearest step, because a dim lamp switching between two steps is seen flickering.
An output sent over DMA and short enough to send in 3 ms is sent four times a
frame with fresh dithering, and there every colour of a lamp dithers once its brightest one passes
that step, so colours blend without steps and too fast to flicker.
It knows nothing of the
configuration contract, so the module translates
([ADR 0030](adr/0030-addressable-led-peripherals.md)). The input
component registers the board's pointer with the LVGL port and nothing else —
the board descriptor carries its input driver as a nullable pointer, so a board
with no digitizer is a board fact rather than a special case in the core, and a
digitizer that fails to answer is logged and survived rather than fatal
([ADR 0019](adr/0019-input-interface-and-touch.md)). The keys component reads the
keys a board carries itself through the same driver, on an `esp_timer` every 5 ms,
and hands each change to the core, which sends it as the USB gamepad's buttons
([ADR 0038](adr/0038-pc-buttons-drive-the-board.md)).

Components own capability-level behavior but do not access board-specific hardware directly.

Components depend on interfaces rather than concrete drivers.

---

# Modules

Modules provide user-visible functionality. Three exist. `lap_timer` owns
lap-time extrapolation, correction and stale-telemetry handling behind a
value-pipeline callback. `rgb_leds` owns the addressable LED outputs: it turns
the `hardware` section into chains, binds each layer's telemetry once, and
repaints every output on its own task at sixty frames a second, so none of its
work runs on a transport read task. Its one event is `LedControl`, which scales
or blanks what it sends; the `telemetry_idle` gate reads the arrival timestamp
the telemetry state service keeps. `controls` samples `input.buttons`,
`input.switch` and the board's own keys on its own task while a dashboard has controls and turns them
into screen and page commands through `controls::DashboardTarget`, which the
dashboard composition drains on an LVGL timer, into backlight steps and into
`LedControl` events ([ADR 0038](adr/0038-pc-buttons-drive-the-board.md)).
A module task is created on the module's first start and kept: a restart parks
and wakes it rather than deleting it and allocates nothing unless the LED
frames must grow ([ADR 0008](adr/0008-instance-owned-module-state.md)).

Modules communicate through platform services rather than directly with each other whenever possible.

Modules use components and never access hardware directly.

---

# Platform

Platform code adapts modules and components to framework-specific presentation and runtime facilities.

Dashboard widgets are platform-specific UI. Reusable widgets receive a pre-bound typed value
pipeline from a startup-only widget binder and own only bounded transform
configuration and LVGL presentation state.

The dashboard composes up to four screens, whose shape widgets may hold widgets
of their own: a container is one LVGL object, so the widgets inside it are placed
relative to its box — and drawn even where they overhang it, which costs an
explicit overflow flag and a measured extra draw size. A slot widget is an area
that switches what it shows: it draws nothing, holds pages of widgets sharing its
box, and shows one of them — cycled by a tap, or raised over that loop for a
bounded time by a telemetry trigger
([ADR 0021](adr/0021-widget-groups-and-slots.md)). Screen loading, the swipe, and
the tap targets that navigate all live in one navigation controller
([ADR 0020](adr/0020-screen-navigation.md)); widgets are built refusing input and
the composition makes only the authored tap targets clickable, so no widget type
knows about input. The dashboard uses no LVGL theme: every object it creates
sets what it draws explicitly, so the build selects no theme and compiles only
the five LVGL classes the widgets are made of (`lv_obj`, `lv_label`,
`lv_image`, `lv_line`, `lv_arc`). Stateful modifiers, including Lap
Timer, are implemented by modules and hidden behind the pipeline callback. Pure
transforms live under `utils/transformers` and do not depend on dashboard or LVGL.
Widgets do not know protocol identifiers or telemetry field names and do not
own telemetry processing, extrapolation, or correction logic.

Platform code may depend on modules and components. Modules must not depend on platform code or UI frameworks.

Neither side simulates telemetry. The SimHub plugin feeds a board directly ([ADR 0035](adr/0035-simhub-plugin-feeds-the-board.md)); the configurator's preview draws what the plugin streams it, and while the configurator holds a board it sits in the middle of the link, forwarding that stream to the board unchanged ([ADR 0034](adr/0034-configurator-telemetry-bridge.md)). With no plugin answering, the preview draws every source as unavailable and shows the placeholders the device itself draws, since the control protocol carries no command for reading values. The firmware carries no development-only telemetry source either, and any that is ever added must stay isolated under `platform/` so production communication can replace it without changing module APIs.

---

# Services

Services provide shared infrastructure used by the core, components, modules, and drivers when appropriate.

They are:

- Logging (the performance collector is a debug component under `firmware/debug/`)
- The configuration contract, the configuration service over it, and the
  transport-facing configuration control
- Telemetry — registry, state and the SimHub protocol under it
- Value smoothing — one follower per telemetry field that glides or predicts
  between packets for the widgets bound to it, behind the same read callback a
  modifier uses ([ADR 0033](adr/0033-value-smoothing-between-packets.md))
- The event bus
- Font and image asset catalogs and package validation, and the leaf font and
  image contracts beside them
- Uploaded asset storage, the shared package header, the shared `SCF1` upload
  engine and the binary session claim over it, plus the font, image and
  firmware kinds on that engine

The `configuration_contract` service component owns the bounded
application value contract. The configuration service parses, validates, and
persists that contract. Module and dashboard implementations depend only on the
contract component, which contains no storage, control protocol, module
implementation, ESP-IDF build configuration, or LVGL widget headers. Shared
font value types live in the leaf `font_contract` component.

Services must remain focused and must not contain hardware-specific application logic.

The font asset service owns the bounded, platform-independent single-package
lifecycle. Its ESP partition adapter lives under `platform/`, while dashboard
code owns the LVGL-specific runtime font registry. This keeps raw flash access
and UI-framework integration out of the service. See
[Font asset storage](font-assets.md) for the persisted format and update rules.
The separate font asset control service owns the bounded serial upload session
and delegates erase, write, validation, and commit operations to the asset
service from a static worker task. The configuration router only switches the
shared transport between normal line routing and the active binary session.

Uploaded images follow the same shape with a different package format: an image
asset service over its own partition and dashboard code owning the LVGL image
descriptors. The two kinds share the `asset_storage` contract, the
`platform/partition_asset_storage` adapter, and one `binary_session` claim: each
kind registers a command prefix and two callbacks, so the router never branches
on what a font or an image is, and a second concurrent upload is refused instead
of raced.

They also share the upload engine itself. A package arrives the same way
whatever it contains — the same `SCF1` framing, the same stop-and-wait sequence
and CRC, the same inactivity timeout, the same worker task and claim — so that
state machine lives once in `services/asset_control`. A kind supplies only its
protocol tag (`FONT`, `IMAGE`, `FW`), its task identity, and two things the
engine cannot know: how to drive its service, and what its `INFO` reply says
about an installed package. Those arrive as plain data — a `Traits` value and an
`Operations` table of function pointers — rather than as a template, so the
binary carries one copy of the machine and `font_asset_control` and
`image_asset_control` are ~90 lines each.

Firmware is the third kind on that engine. `services/firmware_update` receives
an uploaded application image into the inactive OTA slot, streaming it through
`esp_ota_write` rather than through `asset_storage` — nothing maps a firmware
image, so the storage contract under the other two has nothing to offer it. It
is also one component rather than a service and a wrapper over it: fonts and
images split that way because the dashboard reads faces and bitmaps, and nothing
reads a firmware image at runtime. See
[Firmware updates over serial](ota.md) and
[ADR 0022](adr/0022-over-the-air-firmware-updates.md).

The package format under that engine is shared the same way. Both kinds write
the same 32-byte header and commit it identically — payload first, header last,
read back what was stored, reboot before the new package is used — so
`services/asset_package` owns that header, its validation and the update status
and error types. Each kind keeps only what genuinely differs: its magic and
version, its manifest entry decoder, and its catalog. A font face describes
itself and a bitmap does not, which is why an image entry carries geometry and a
font entry does not. Images are
converted by the configurator to the layout and size the display draws; the
device holds no decoder. See [Image asset storage](image-assets.md) and
[ADR 0018](adr/0018-uploaded-image-assets.md).

The desktop configurator edits dashboard widgets in the logical display
coordinate space: the canvas and the inspector both mutate one sparse draft, editor state such as the screen being edited is not a
document property, and the draft owns its target board identity, so it resolves
the board profile while no device is connected. See
[Authoring in the configurator](device-configuration.md#authoring-in-the-configurator).

---

# Drivers

Drivers implement hardware-specific functionality.

Board-specific display continuity measures stay out of the generic display
interface. ESP-IDF shutdown handlers blank the backlight before a software
reset: the display component stops the LEDC output that dims it, and the Guition
JC1060P470C driver drives its pin low for the time before dimming starts, since
LEDC takes the pin over the GPIO matrix. Keeping the ESP32-P4 MIPI-DSI display
interrupts cache-safe during flash writes is a build measure rather than driver
code: `CONFIG_LCD_DSI_ISR_CACHE_SAFE` in the P4 defaults, plus the first of the
version-pinned `esp_lvgl_port` patches under `firmware/patches/` — a stack of
ten, one concern each, that `firmware/cmake/` applies in order — so the port's
flush callback honours it. One further pinned patch keeps LVGL 9.6.0's PPA
backend from handing the accelerator fills too small to outrun the processor.
A second, applied on every board, makes the software renderer draw circles,
rings and arcs faster without changing a pixel (ADR 0026). The board's
own defaults keep its High-Speed USB port in slave/IRQ mode rather than DMA:
ESP32-P4 rev 1.x can hand the TinyUSB DWC2
driver an invalid EP0 setup-packet DMA address, and enumeration fails.

What exists:

- Display drivers, one per board (T-Display-S3, Guition ESP32-4848S040,
  Guition JC1060P470C)
- One touch driver, the GT911
- Transport drivers: UART, USB CDC and an opt-in USB-Serial-JTAG fallback for
  the P4, over a shared `transport_common`. The USB CDC driver owns the whole native USB
  device, which on a board that has one enumerates as a composite CDC serial
  port plus an HID gamepad

Drivers implement interfaces used by components. A display or input driver
descriptor carries a context, the driver's one static state, which each of its
callbacks receives, as module descriptors do.

Drivers should not contain application logic.

---

# Interfaces

Interfaces define contracts between components and drivers.

Components depend on interfaces rather than concrete implementations.

Every hardware implementation should satisfy the same interface.

Interfaces should remain small and must not contain board-specific pin assignments or device logic.

---

# Communication

Communication with external software is handled through a dedicated platform
communication composition.

The communication protocol should be isolated from business logic.

Changing the transport should not require rewriting modules.

The communication composition owns the configuration control endpoint, the
font and image asset control endpoints and the binary-session claim they share,
the line/binary router, and the concrete telemetry protocol. A dedicated
platform composition owns and configures the concrete transport adapters
supported by the selected board. The core receives only `ITransport` and uses
no UART, USB CDC, ESP-IDF UART type, SimHub identifier, or protocol class; it
owns the transport composition by value, so its translation units compile
against those adapters' headers without naming anything in them. The
composition holds one slot for the transports the build compiles and fills it
at startup from the board's `uart_supported` and `native_usb_cdc_supported` and
the configured link; what the core asks of the link later, such as silencing
logs at the end of startup, goes through `ITransport`.

Possible transports include:

- USB Serial
- WebSocket
- BLE
- Wi-Fi
- Future protocols

Each link's router owns line assembly for both line-oriented concerns: it
splits the byte stream once, hands `@PR:` lines to configuration control and
every other complete line — terminator stripped, bounded at
`telemetry::kMaximumTelemetryLineLength` — to the telemetry protocol, which
decodes it and holds no partial line of its own.

Telemetry ingestion is split into a registry and mutable state. The firmware
knows no field names: the registry takes its fields from the running documents'
tables, wire id and type for each, plus the ten system fields it reads itself,
and swaps its wire-id lookup atomically when an `APPLY` changes a table, keeping
the slot of every field both tables share (ADR 0051). The protocol resolves each
line's wire id through it. The state stores current typed values in fixed slots
indexed by handles that carry a generation, so a handle a table dropped reads
unavailable. Modules and widgets read only pre-bound handles; periodic paths
perform no name lookup.

---

# Device Configuration

The desktop configurator is the authoring and device-management tool. Its
window is a rail of seven workspaces — Dashboard, Modules, Controls, Protocol,
Configs, Firmware, Info — over one page at a time; Dashboard, Modules and
Protocol each own one of the three configuration documents, which is why each
can say on its own whether its settings are saved, Modules authors the
addressable LED outputs, a strip and a matrix each on its own pin (ADR 0030),
and Controls what the PC's buttons do on the board (ADR 0038). Debug tooling is
a second Electron application built from the same package, and the product
bundle carries no debug code (ADR 0028).

A firmware build owns one immutable `BoardDefinition`: the board identifier,
the display driver, the default telemetry transport, one factory payload per
document, and private validation metadata such as display bounds and the UART
pin pair. The display and input drivers are nullable — a board without a panel
or a digitizer is a board fact, read in one place. Firmware reports only the
stable board identifier; the configurator maps it to a local profile with the
logical display dimensions, and every configuration document must carry a
matching identifier. A freshly flashed or reset board therefore runs an enabled
display with an empty dashboard, and a board that declares no display starts no
LVGL and keeps its link, transport and modules.

The configuration is bounded sparse JSON, used unchanged for authoring and for
the device, transferred and stored as three documents — `dashboard`, `modules`,
`protocol` — each with its own NVS record, generation, payload bound and answer
to whether a restart is owed
([ADR 0024](adr/0024-separate-configuration-documents.md)). In memory they are
one structure, so a rule spanning sections stays one check. Firmware parses and
validates JSON on the configuration path only; runtime code uses bounded typed
structures. Fonts and images are uploaded packages a widget references by
identifier, and a missing family or image is a composition error rather than a
fallback; LVGL's one built-in font (UNSCII 8) is compiled only because LVGL
needs one, and only the debug overlay draws with it. NVS record formats stay
private to the configuration service; external tools use the public control
protocol, which names the document it acts on. The rules are in
[device-configuration.md](device-configuration.md) and
[dashboard-widgets.md](dashboard-widgets.md).

---

# Event System

The firmware distributes information through an event-driven architecture whenever appropriate.

Examples:

- telemetry updates
- button presses
- encoder rotation
- page changes
- connection state

The event system reduces coupling between modules.

---

# Scheduling

Pitrig runs on FreeRTOS, but it does not add a central application scheduler.
Each subsystem owns the mechanism appropriate to its work:

- FreeRTOS tasks for blocking or long-running service operations;
- LVGL timers for periodic rendering;
- Event Bus callbacks for short module updates.

A central scheduler requires a separate architectural decision if a future
cross-subsystem timing requirement cannot be represented by these mechanisms.

Every board has two cores. The LVGL task runs on `PITRIG_RENDER_CORE` (1) and
everything that serves the link on `PITRIG_COMMUNICATION_CORE` (0), both in
`pitrig_features.hpp`, so parsing a telemetry chunk, validating a 192 KB
document or a live apply never time-slices with a frame. These are all the
tasks Pitrig creates or configures; ESP-IDF's own (`main`, which returns when
startup ends, `esp_timer`, `ipc`, idle) are left out. On one core the higher
priority runs first.

| Task | Created by | Core | Priority | Stack | Memory | Task watchdog |
| --- | --- | --- | --- | --- | --- | --- |
| `usb_cdc_rx`, `uart_rx` or `usb_jtag_rx` | the link's read task (`transport_common`) | 0 | 5 | 4 KB | static | yes |
| `TinyUSB` | `esp_tinyusb`, for `transport/usb_cdc` | 0 | 5 | 4 KB | heap | no |
| `configuration_control` | `services/configuration_control` | 0 | 4 | 7.5 KB | static | no |
| `asset_upload` | `services/asset_control` | 0 | 4 | 4 KB | static | no |
| `render_trigger` | the dashboard, display boards only | 0 | 4 | 3 KB | static | yes |
| `rgb_leds` | `modules/rgb_leds` on its first start, then kept | 0 | 3 | 6 KB | internal heap, once | while it runs |
| `controls` | `modules/controls` on its first start, then kept | 0 | 3 | 3 KB | internal heap, once | while it runs |
| `graphSample` | the first graph widget, then kept | 0 | 2 | 3 KB | static | no |
| `taskLVGL` | `esp_lvgl_port`, started by `components/display` | 1 | 4 | 10 KB | internal heap | no |
| `lvglFlush` | port patch `flush-worker`, on the first flush of a DSI or RGB panel the port flushes | 0 | 5 | 3 KB | heap | no |
| `lvglRecon` | port patch `dsi-full-strips`, a DSI panel in strip mode | 0 | 5 | 3 KB | heap | no |
| `lvglSched` | port patch `burst-scheduled-frames`, only with `CONFIG_PITRIG_DISPLAY_VSYNC_LOCK` | 0 | 6 | 2 KB | heap | no |
| `performance` | `debug/performance`, debug builds only | 1 | 1 | 2 KB | static | no |

The task watchdog (`CONFIG_ESP_TASK_WDT_PANIC`, 10 s) watches only the tasks
that feed it, marked above (ADR 0025). The render trigger feeds it only after it
takes the LVGL lock, which is how a wedged LVGL task is caught. `@PR:DIAG` on a
debug build reports the free stack of every task above except `TinyUSB`,
`lvglFlush`, `lvglRecon` and `lvglSched`.

The code relies on these rules; a change that breaks one needs a new design,
not only a new priority:

- On core 0 the read task (5) runs a received chunk to the end before the
  render trigger (4) starts the single pass it requested. While the
  configuration-control task parses or applies a document, `rgb_leds`,
  `controls` and `graphSample` wait: LED frames and graph samples stop for that
  time.
- A value-smoothing follower is a seqlock with one writer at a time: `sample()`
  on the read task, or the re-arm on the configuration-control task, which
  clears `armed` before it writes. Both run on core 0 and the control task has
  the lower priority, so it never runs while the read task is inside
  `sample()`.
- Event-bus handlers run on the publishing task (telemetry on the read task,
  the LED control event on `controls`), after the bus lock is released.
  `unsubscribe` waits until no handler of that subscription runs, so a module
  may release what its handler reads as soon as it returns. A handler therefore
  never unsubscribes, and nothing unsubscribes while it holds the LVGL lock or
  any lock a handler takes.
- Lock order: the LVGL lock before the graph sampler's lock; `graphSample`
  never takes the LVGL lock. The event bus, telemetry state, lap timer and
  track map locks come last and are held for a copy; the configuration
  service's board record and settings locks also cover their NVS write. None of
  them takes another lock, and all are static FreeRTOS mutexes.
- The read task never takes the LVGL lock, but it can wait a moment for the lap
  timer's and the track map's locks, which the LVGL task also takes for a copy.

Dashboard rendering combines the three so a telemetry change is not delayed by
a widget timer period. The dashboard composition subscribes to telemetry update
events; the handler signals a small render-trigger task, which takes the LVGL
lock, marks the widget render timers ready, releases the lock, and wakes the
LVGL task. The next LVGL pass therefore reads the changed values and refreshes
immediately. The periodic widget timers run at `LV_DEF_REFR_PERIOD` (4 ms) and
are the clock for everything a telemetry burst does not drive — free-running
module sources, blinking, a held styling rule; the trigger adds no polling and
makes no LVGL call outside the LVGL lock, and the task that committed the
telemetry never waits for the LVGL lock. Those timers and the slot controller skip
instances whose screen is neither the active one nor the one animating out, and
are woken once when a screen is shown so it catches up on the next pass; graph
widgets are exempt, because the render is what drains their sampler's ring.

While a refresh is already drawing, the handler skips the trigger. A driver
that waits for the display before reusing a frame buffer keeps the LVGL lock
for most of a display period, and both the refresh timer and the widget timers
are overdue when it returns, so the pass that follows reads the update without
being woken. Waking anyway would only place the trigger task in the lock queue
ahead of the next frame. The display component owns that state because it owns
the LVGL lifecycle; rendering pace stays a property of the display, not of the
telemetry rate.

What the dashboard must know about how frames reach the panel it reads from
`display::composition()`: whether damage is copied as whole rows, whether every
frame is already tear-free, and whether frames start from the telemetry burst
instead of the render trigger's wake. The display component derives them from
the `driver::Configuration` the board's driver returned, and the last one also
from the port's vsync-lock option, so no widget reads a board's Kconfig.

Long-running work must execute in dedicated tasks.

Blocking operations should be avoided.

Time-critical operations should use DMA or hardware acceleration whenever available.

---


# Extending Pitrig

Adding a new feature should usually involve:

1. Creating a module.
2. Reusing existing components and services.
3. Adding a component only when a new hardware capability is required.
4. Reusing an existing interface.
5. Implementing a driver only when new hardware is introduced.

The firmware core should rarely require modification.

---

# Architectural Rules

The following rules should always be respected.

- The core must not know specific hardware.
- Modules must not access hardware directly.
- Components must not depend on concrete drivers.
- Drivers must not contain business logic.
- New hardware should primarily require new drivers.
- Configuration should replace hardcoded behavior whenever practical.
- Public interfaces should remain stable.
- Prefer composition over inheritance.
- Prefer explicit dependencies.
- Avoid global mutable state. What remains is deliberate and enumerated: the
  dashboard instance `g_dashboard` with the render trigger's task storage, the
  graph sampler's one task and mutex, the guard that installs LVGL's glyph
  allocator once, TinyUSB's `active_transport` (its callbacks carry no context),
  the ws2812 RMT channel table, and `boot_guard`'s RTC record, which has to
  outlive the reset it counts. The link transports are not among them: the
  core's transport composition holds the one the board selected.
- Keep components small and focused.
- Avoid introducing new abstractions unless they solve a demonstrated problem.
