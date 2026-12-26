#pragma once

#include <cstdint>
#include <span>
#include <string_view>

#include "display_handle.hpp"

namespace pitrig::configuration {
struct ApplicationConfiguration;
struct DashboardConfiguration;
}
namespace pitrig::font_assets {
class Service;
}
namespace pitrig::image_assets {
class Service;
}
namespace pitrig::module_composition {
struct Modules;
}
namespace pitrig::telemetry {
class ITelemetryReader;
class ITelemetryRegistry;
}
namespace pitrig::events {
class EventBus;
}
namespace pitrig::value_smoothing {
class Service;
}
namespace pitrig::track_map {
class Service;
}
namespace pitrig::controls {
class DashboardTarget;
}
namespace pitrig::display_color {
class Correction;
}

namespace pitrig::dashboard_composition {

struct Dashboard;

[[nodiscard]] Dashboard& instance();

[[nodiscard]] bool show_startup_screen(
    display::Handle screen, const configuration::ApplicationConfiguration& configuration);

void dismiss_startup_screen(const configuration::ApplicationConfiguration& configuration,
                            bool wait_for_minimum);

using PanelCheckDone = void (*)(bool confirmed, std::uint8_t panel, void* context);
using PanelCheckPostpone = bool (*)(void* context);

[[nodiscard]] bool show_panel_check(display::Handle screen, std::uint8_t panel,
                                    std::uint8_t panel_count, PanelCheckDone done,
                                    PanelCheckPostpone postpone, void* context);

[[nodiscard]] bool show_update_notice(display::Handle screen, std::string_view offered,
                                      std::string_view installed);

[[nodiscard]] bool load_fonts(Dashboard& dashboard, const font_assets::Service& font_assets,
                              std::span<std::uint8_t> storage);

[[nodiscard]] std::size_t image_bytes_required(
    const configuration::ApplicationConfiguration& configuration,
    const image_assets::Service& image_assets);

[[nodiscard]] bool load_images(Dashboard& dashboard,
                               const configuration::ApplicationConfiguration& configuration,
                               const image_assets::Service& image_assets,
                               std::span<std::uint8_t> storage,
                               display_color::Correction* correction);

[[nodiscard]] bool images_available(const configuration::ApplicationConfiguration& configuration,
                                    const image_assets::Service& image_assets,
                                    const Dashboard& dashboard);

[[nodiscard]] bool images_loaded(const configuration::ApplicationConfiguration& configuration,
                                 const Dashboard& dashboard);

[[nodiscard]] bool start_render_trigger(Dashboard& dashboard, events::EventBus& event_bus);

[[nodiscard]] bool create(display::Handle screen,
                          const configuration::ApplicationConfiguration& configuration,
                          module_composition::Modules& modules, Dashboard& dashboard,
                          const telemetry::ITelemetryRegistry& telemetry_registry,
                          const telemetry::ITelemetryReader& telemetry,
                          value_smoothing::Service* smoothing, const track_map::Service* track_map);

[[nodiscard]] bool fonts_available(const configuration::ApplicationConfiguration& configuration,
                                   const Dashboard& dashboard);

[[nodiscard]] bool rebinds_all(const configuration::ApplicationConfiguration& previous,
                               const configuration::ApplicationConfiguration& candidate);

[[nodiscard]] bool apply_incremental(const configuration::ApplicationConfiguration& previous,
                                     const configuration::ApplicationConfiguration& next,
                                     Dashboard& dashboard);

void follow_configuration(const configuration::ApplicationConfiguration& from,
                          const configuration::ApplicationConfiguration& to, Dashboard& dashboard);

void destroy(Dashboard& dashboard);

[[nodiscard]] controls::DashboardTarget* control_target();

}
