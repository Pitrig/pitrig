#include "module_composition.hpp"

#include "application_configuration.hpp"
#include "event_bus.hpp"
#include "logger.hpp"
#include "telemetry_registry.hpp"

namespace pitrig::module_composition {
namespace {

constexpr char kTag[] = "modules";

enum class Module : std::size_t {
  lap_timer,
  rgb_leds,
  controls,
};

[[nodiscard]] Modules& modules_of(void* const context) { return *static_cast<Modules*>(context); }

bool start_lap_timer(void* const context) {
  Modules& modules = modules_of(context);
  const Services& services = modules.services;
  modules.lap_timer_started =
      services.event_bus != nullptr && services.reader != nullptr &&
      modules.lap_timer.start(*services.event_bus, *services.reader, modules.lap_time);
  if (!modules.lap_timer_started) {
    log::error(kTag, "Failed to subscribe Lap Timer to telemetry");
  }
  return modules.lap_timer_started;
}

void stop_lap_timer(void* const context) {
  Modules& modules = modules_of(context);
  modules.lap_timer.stop();
  modules.lap_timer_started = false;
}

bool start_rgb_leds(void* const context) {
  Modules& modules = modules_of(context);
  const Services& services = modules.services;
  if (services.event_bus == nullptr || services.registry == nullptr ||
      services.reader == nullptr || services.led_driver == nullptr ||
      modules.configuration == nullptr) {
    return false;
  }
  modules.rgb_leds_started =
      modules.rgb_leds.start(*services.event_bus, *services.registry, *services.reader,
                             *services.led_driver, *modules.configuration);
  if (!modules.rgb_leds_started) {
    log::error(kTag, "No addressable LED output came up");
  }
  return modules.rgb_leds_started;
}

void stop_rgb_leds(void* const context) {
  Modules& modules = modules_of(context);
  modules.rgb_leds.stop();
  modules.rgb_leds_started = false;
}

bool start_controls(void* const context) {
  Modules& modules = modules_of(context);
  const Services& services = modules.services;
  if (services.event_bus == nullptr || services.registry == nullptr ||
      services.reader == nullptr || services.settings == nullptr ||
      modules.configuration == nullptr) {
    return false;
  }
  modules.controls_started = modules.controls.start(
      *services.event_bus, *services.registry, *services.reader, *services.settings,
      services.dashboard, services.keys, *modules.configuration);
  if (!modules.controls_started) {
    log::error(kTag, "Button controls did not start");
  }
  return modules.controls_started;
}

void stop_controls(void* const context) {
  Modules& modules = modules_of(context);
  modules.controls.stop();
  modules.controls_started = false;
}

[[nodiscard]] bool has_rgb_output(const configuration::ApplicationConfiguration& configuration) {
  return configuration.device_count > 0;
}

template <typename Source>
[[nodiscard]] bool uses_lap_timer(const Source& source) {
  for (std::size_t index = 0; index < source.modifier_count; ++index) {
    if (source.modifiers[index].type == configuration::ValueModifierType::lap_timer) {
      return true;
    }
  }
  return false;
}

[[nodiscard]] bool enabled_for(const Modules& modules, const Module module,
                               const configuration::ApplicationConfiguration& configuration) {
  switch (module) {
    case Module::lap_timer:
      return lap_timer_used(configuration);
    case Module::rgb_leds:
      return modules.services.led_driver != nullptr && has_rgb_output(configuration);
    case Module::controls:
      return controls::used(configuration);
  }
  return false;
}

[[nodiscard]] bool restart(Modules& modules, const Module module,
                           const configuration::ApplicationConfiguration& configuration) {
  modules.configuration = &configuration;
  return modules.manager.restart_at(static_cast<std::size_t>(module),
                                    enabled_for(modules, module, configuration));
}

[[nodiscard]] bool controls_current(const Modules& modules,
                                    const configuration::ApplicationConfiguration& configuration) {
  return modules.services.registry != nullptr &&
         modules.controls.plan_matches(*modules.services.registry, configuration);
}

}

bool lap_timer_used(const configuration::ApplicationConfiguration& configuration) {
  bool used{};
  configuration::for_each_dashboard_source(configuration.dashboard, [&used](const auto& source) {
    used = used || uses_lap_timer(source);
  });
  return used;
}

bool start(Modules& modules, const Services& services,
           const configuration::ApplicationConfiguration& configuration) {
  modules.manager.clear();
  modules.services = services;
  modules.configuration = &configuration;
  modules.lap_timer_started = false;
  modules.rgb_leds_started = false;
  modules.controls_started = false;
  modules.lap_time =
      services.registry == nullptr
          ? telemetry::Handle{}
          : services.registry->resolve(telemetry::system_fields::kSessionLapCurrentTime.wire);
  static_assert(static_cast<std::size_t>(Module::lap_timer) == 0);
  static_assert(static_cast<std::size_t>(Module::rgb_leds) == 1);
  static_assert(static_cast<std::size_t>(Module::controls) == 2);
  const modules::Descriptor descriptors[] = {
      {.enabled = enabled_for(modules, Module::lap_timer, configuration),
       .start = &start_lap_timer,
       .stop = &stop_lap_timer,
       .context = &modules},
      {.enabled = enabled_for(modules, Module::rgb_leds, configuration),
       .start = &start_rgb_leds,
       .stop = &stop_rgb_leds,
       .context = &modules},
      {.enabled = enabled_for(modules, Module::controls, configuration),
       .start = &start_controls,
       .stop = &stop_controls,
       .context = &modules},
  };
  for (const modules::Descriptor& descriptor : descriptors) {
    if (!modules.manager.add(descriptor)) {
      modules.manager.clear();
      log::error(kTag, "Failed to register configured modules");
      return false;
    }
  }
  return modules.manager.start_all();
}

bool apply_modules(Modules& modules, const configuration::ApplicationConfiguration& candidate) {
  if (!restart(modules, Module::rgb_leds, candidate)) {
    return false;
  }
  if (!controls_current(modules, candidate)) {
    (void)restart(modules, Module::controls, candidate);
  }
  return true;
}

bool before_dashboard(Modules& modules, const configuration::ApplicationConfiguration& previous,
                      const configuration::ApplicationConfiguration& candidate) {
  return lap_timer_used(previous) == lap_timer_used(candidate) ||
         restart(modules, Module::lap_timer, candidate);
}

bool after_dashboard(Modules& modules, const configuration::ApplicationConfiguration& candidate,
                     const bool rebuilt) {
  if (!rebuilt && controls_current(modules, candidate)) {
    return true;
  }
  return restart(modules, Module::controls, candidate);
}

}
