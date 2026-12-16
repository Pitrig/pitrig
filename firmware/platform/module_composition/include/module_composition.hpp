#pragma once

#include <cstddef>

#include "controls.hpp"
#include "lap_timer.hpp"
#include "led_driver.hpp"
#include "module_manager.hpp"
#include "rgb_leds.hpp"

namespace pitrig::configuration {
struct ApplicationConfiguration;
class ConfigurationService;
}
namespace pitrig::events {
class EventBus;
}
namespace pitrig::telemetry {
class ITelemetryReader;
class ITelemetryRegistry;
}

namespace pitrig::module_composition {

struct Services {
  events::EventBus* event_bus{};
  const telemetry::ITelemetryRegistry* registry{};
  const telemetry::ITelemetryReader* reader{};
  const led::driver::Driver* led_driver{};
  configuration::ConfigurationService* settings{};
  controls::DashboardTarget* dashboard{};
  const keys::Keys* keys{};
};

struct Modules {
  Services services{};
  const configuration::ApplicationConfiguration* configuration{};
  telemetry::Handle lap_time{};
  lap_timer::LapTimer lap_timer;
  bool lap_timer_started{};
  rgb_leds::RgbLeds rgb_leds;
  bool rgb_leds_started{};
  controls::Controls controls;
  bool controls_started{};
  modules::Manager manager;
};

[[nodiscard]] bool start(Modules& modules, const Services& services,
                         const configuration::ApplicationConfiguration& configuration);

[[nodiscard]] bool apply_modules(Modules& modules,
                                 const configuration::ApplicationConfiguration& candidate);

[[nodiscard]] bool before_dashboard(Modules& modules,
                                    const configuration::ApplicationConfiguration& previous,
                                    const configuration::ApplicationConfiguration& candidate);

[[nodiscard]] bool after_dashboard(Modules& modules,
                                   const configuration::ApplicationConfiguration& candidate,
                                   bool rebuilt);

[[nodiscard]] bool lap_timer_used(const configuration::ApplicationConfiguration& configuration);

}
