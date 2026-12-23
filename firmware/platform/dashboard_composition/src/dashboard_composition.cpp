#include "dashboard_composition.hpp"

#include <cstddef>
#include <cstdint>
#include <cstring>
#include <span>

#include "application_configuration.hpp"
#include "boot_splash.hpp"
#include "dashboard_assets.hpp"
#include "dashboard_layout.hpp"
#include "dashboard_screens.hpp"
#include "dashboard_state.hpp"
#include "dashboard_storages.hpp"
#include "display.hpp"
#include "esp_attr.h"
#include "esp_lvgl_port.h"
#include "logger.hpp"
#include "lvgl.h"
#include "module_composition.hpp"
#include "pitrig_features.hpp"
#include "telemetry_events.hpp"
#include "telemetry_registry.hpp"
#include "widget_type_ops.hpp"

namespace pitrig::dashboard_composition {
namespace {

constexpr char kTag[] = "dashboard";
constexpr std::uint32_t kMinimumStartupScreenDurationMs = 2'000;

telemetry::TelemetryRead read_lap_timer_modifier(void* const context) {
  telemetry::TelemetryRead value{};
  if (context == nullptr) {
    return value;
  }
  const lap_timer::LapTimer::Snapshot snapshot =
      static_cast<lap_timer::LapTimer*>(context)->snapshot();
  value.handle.type = telemetry::ValueType::uint32;
  value.value.typed.uint32_value = snapshot.time_ms;
  value.available = snapshot.available;
  value.revision = snapshot.available ? std::uint64_t{snapshot.time_ms} + 1U : 0U;
  return value;
}

[[nodiscard]] dashboard::frame::ModifierReaders modifier_readers(
    module_composition::Modules& modules) {
  dashboard::frame::ModifierReaders readers{};
  readers[static_cast<std::size_t>(configuration::ValueModifierType::lap_timer)] = {
      .read = modules.lap_timer_started ? &read_lap_timer_modifier : nullptr,
      .context = modules.lap_timer_started ? static_cast<void*>(&modules.lap_timer) : nullptr,
  };
  return readers;
}

void wake_widgets(void* const context) { static_cast<Dashboard*>(context)->widgets.wake_all(); }

void catch_up_widgets(void* const context) {
  static_cast<Dashboard*>(context)->widgets.catch_up_all();
}

void on_screen_shown(void* const context) {
  Dashboard& dashboard = *static_cast<Dashboard*>(context);
  dashboard.widgets.wake_all();
  dashboard.slots.wake();
}

void on_telemetry_updated(const events::Event&, void* const context) {
  lvgl_port_disp_note_feed_line();
  if (display::rendering_in_progress()) {
    return;
  }
  static_cast<Dashboard*>(context)->render_trigger.request();
}

[[nodiscard]] bool register_widget_types(Dashboard& dashboard) {
  if (!lvgl_port_lock(0)) {
    log::error(kTag, "Failed to lock LVGL for the widget table");
    return false;
  }
  dashboard.widgets.clear();
  dashboard.graph.collection.set_renders_when_hidden(true);
  const bool registered =
      dashboard.widgets.add(widget_descriptor<SlotWidgetOps<SlotWidgets>>(dashboard.slot)) &&
      dashboard.widgets.add(widget_descriptor<ValueWidgetOps<ShapeWidgets>>(dashboard.shape)) &&
      dashboard.widgets.add(widget_descriptor<ValueWidgetOps<TextWidgets>>(dashboard.text)) &&
      dashboard.widgets.add(widget_descriptor<ValueWidgetOps<BarWidgets>>(dashboard.bar)) &&
      dashboard.widgets.add(widget_descriptor<ValueWidgetOps<ArcWidgets>>(dashboard.arc)) &&
      dashboard.widgets.add(
          widget_descriptor<ValueWidgetOps<IndicatorWidgets>>(dashboard.indicator)) &&
      dashboard.widgets.add(widget_descriptor<ValueWidgetOps<GraphWidgets>>(dashboard.graph)) &&
      dashboard.widgets.add(widget_descriptor<ValueWidgetOps<ImageWidgets>>(dashboard.image)) &&
      dashboard.widgets.add(
          widget_descriptor<ValueWidgetOps<TrackMapWidgets>>(dashboard.track_map)) &&
      dashboard.widgets.add(widget_descriptor<ValueWidgetOps<TableWidgets>>(dashboard.table));
  lvgl_port_unlock();
  if (!registered) {
    log::error(kTag, "Failed to register dashboard widget types");
  }
  return registered;
}

[[nodiscard]] bool attach_slots_and_navigation(
    const configuration::ApplicationConfiguration& configuration, const dashboard::Layout& layout,
    Dashboard& dashboard) {
  if (!lvgl_port_lock(0)) {
    log::warn(kTag, "Failed to lock LVGL for slots and screen navigation");
    return true;
  }
  dashboard.slots.set_page_shown(&catch_up_widgets, &dashboard);
  const bool attached = screens::attach_slots(configuration, dashboard);
  dashboard.navigation.attach(layout.screens);
  dashboard.navigation.set_transition(configuration.dashboard.transition);
  dashboard.navigation.set_loop(screens::loop_mask(configuration));
  dashboard.navigation.set_screen_shown(&on_screen_shown, &dashboard);
  screens::attach_layers(configuration, dashboard);
  lvgl_port_unlock();
  return attached;
}

}

Dashboard::Dashboard() = default;

EXT_RAM_BSS_ATTR Dashboard g_dashboard;
dashboard::render_trigger::Trigger::TaskStorage g_render_trigger_task;

Dashboard& instance() { return g_dashboard; }

bool show_startup_screen(const display::Handle screen,
                         const configuration::ApplicationConfiguration& configuration) {
  (void)configuration;
  lv_display_t* const display = display::lvgl_display(screen);
  return g_dashboard.splash.show(display, lv_display_get_layer_top(display));
}

void dismiss_startup_screen(const configuration::ApplicationConfiguration& configuration,
                            const bool wait_for_minimum) {
  if (!screens::will_render_content(configuration)) {
    return;
  }
  g_dashboard.splash.dismiss(wait_for_minimum ? kMinimumStartupScreenDurationMs : 0);
}

bool show_panel_check(const display::Handle screen, const std::uint8_t panel,
                      const std::uint8_t panel_count, const PanelCheckDone done,
                      const PanelCheckPostpone postpone, void* const context) {
  lv_display_t* const display = display::lvgl_display(screen);
  if (display == nullptr) {
    return false;
  }
  return g_dashboard.panel_check.show(
      display, lv_display_get_layer_top(display),
      {.panel = panel,
       .panel_count = panel_count,
       .done = done,
       .postpone = postpone,
       .context = context});
}

bool show_update_notice(const display::Handle screen, const std::string_view offered,
                        const std::string_view installed) {
  lv_display_t* const display = display::lvgl_display(screen);
  if (display == nullptr || !lvgl_port_lock(0)) {
    return false;
  }
  const bool shown = !g_dashboard.panel_check.active() &&
                     g_dashboard.update_notice.show(display, lv_display_get_layer_top(display),
                                                    offered, installed);
  lvgl_port_unlock();
  return shown;
}

bool create(const display::Handle screen,
            const configuration::ApplicationConfiguration& configuration,
            module_composition::Modules& modules, Dashboard& dashboard_state,
            const telemetry::ITelemetryRegistry& telemetry_registry,
            const telemetry::ITelemetryReader& telemetry, value_smoothing::Service* const smoothing,
            const track_map::Service* const track_map) {
  lv_display_t* const display = display::lvgl_display(screen);
  if (display == nullptr) {
    log::error(kTag, "Dashboard display is unavailable");
    return false;
  }
  const std::size_t screen_count = screens::create(display, configuration, dashboard_state);
  if (screen_count == 0) {
    log::error(kTag, "Dashboard screen is unavailable");
    return false;
  }
  const dashboard::Layout layout{.display = display,
                                 .screens = std::span{dashboard_state.screens}.first(screen_count),
                                 .containers = dashboard_state.containers,
                                 .pages = dashboard_state.pages,
                                 .layers = dashboard_state.layers};
  assets::release_unused_fonts(configuration, dashboard_state.fonts);
  if (!assets::acquire_fonts(configuration, dashboard_state.fonts)) {
    log::error(kTag, "One or more configured fonts could not be created");
    return false;
  }

  const dashboard::frame::ModifierReaders readers = modifier_readers(modules);
  for (WidgetStorage* const storage : storages(dashboard_state)) {
    storage->layout = layout;
    storage->dashboard = &configuration.dashboard;
    storage->fonts = &dashboard_state.fonts;
    storage->registry = &telemetry_registry;
    storage->telemetry = &telemetry;
    storage->modifier_readers = readers;
    storage->smoothing = smoothing;
  }
  dashboard_state.image.images = &dashboard_state.images;
  dashboard_state.track_map.track_map = track_map;
  dashboard_state.shape.container_slots = dashboard_state.containers;
  dashboard_state.slot.page_slots = dashboard_state.pages;

  bool initialized = register_widget_types(dashboard_state);
  if (initialized && !dashboard_state.widgets.create_all()) {
    initialized = false;
  }
  if (initialized && !screens::apply_container_clipping(configuration, dashboard_state)) {
    log::error(kTag, "Failed to apply container clipping");
    initialized = false;
  }
  if (!screens::apply_z_order(configuration, dashboard_state)) {
    log::error(kTag, "Failed to apply dashboard widget Z order");
    initialized = false;
  }
  if (!attach_slots_and_navigation(configuration, layout, dashboard_state)) {
    initialized = false;
  }
  if (!screens::bind_actions(configuration, dashboard_state)) {
    log::error(kTag, "Failed to bind dashboard tap actions");
    initialized = false;
  }
  display::restart_frame_mode_choice(display);

#if PITRIG_DEBUG
  dashboard::overlays::create(dashboard_state.overlays, display);
#endif
  dashboard_state.composed = initialized;
  return initialized;
}

void destroy(Dashboard& dashboard) {
  dashboard.composed = false;
  if (lvgl_port_lock(0)) {
    dashboard.navigation.detach();
    dashboard.slots.clear();
    dashboard.widgets.clear();
    screens::release(dashboard);
    lvgl_port_unlock();
  }
#if PITRIG_DEBUG
  dashboard::overlays::destroy(dashboard.overlays);
#endif
}

bool start_render_trigger(Dashboard& dashboard, events::EventBus& event_bus) {
  if (dashboard.render_trigger.started()) {
    return false;
  }
  if (!dashboard.render_trigger.start(&wake_widgets, &dashboard, g_render_trigger_task)) {
    log::error(kTag, "Failed to start the render trigger task");
    return false;
  }
  dashboard.telemetry_subscription =
      event_bus.subscribe(telemetry::kTelemetryUpdatedEvent, &on_telemetry_updated, &dashboard);
  if (!dashboard.telemetry_subscription.valid) {
    log::error(kTag, "Failed to subscribe the render trigger to telemetry");
    return false;
  }
  return true;
}

}
