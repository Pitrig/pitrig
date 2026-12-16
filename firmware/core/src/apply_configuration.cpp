#include <cstddef>
#include <span>

#include "application.hpp"
#include "application_configuration.hpp"
#include "configuration_service.hpp"
#include "dashboard_composition.hpp"
#include "image_asset_service.hpp"
#include "logger.hpp"
#include "module_composition.hpp"

namespace pitrig {
namespace {

constexpr char kTag[] = "pitrig";

}

value_smoothing::Service* start_value_smoothing(
    Application& application, const configuration::ApplicationConfiguration& configuration) {
  value_smoothing::Service& service = application.services.value_smoothing;
  if (!service.start(configuration.dashboard.smoothing)) {
    log::error(kTag, "Value smoothing could not subscribe to telemetry");
  }
  return service.attached() ? &service : nullptr;
}

void hold_asset_memory(Application& application) {
  application.communication.hold_asset_memory(application.platform.font_memory.bytes().size(),
                                              application.platform.image_memory.bytes().size());
}

track_map::Service* track_map_service(Application& application) {
  track_map::Service& service = application.services.track_map;
  return service.active() ? &service : nullptr;
}

display_color::Correction* color_correction(Application& application) {
  return application.color_correction.has_value() ? &*application.color_correction : nullptr;
}

namespace {

void follow_swap(Application& application, const configuration::ApplicationConfiguration& from) {
  if (application.display.valid()) {
    dashboard_composition::follow_configuration(
        from, application.services.configuration.current(), dashboard_composition::instance());
  }
}

void bind_fields(Application& application) {
  if (!application.services.telemetry_registry.assign(
          application.services.configuration.current())) {
    log::error(kTag, "Telemetry fields could not be bound for the configuration");
  }
}

void revert(Application& application, configuration::ConfigurationService& service) {
  const configuration::ApplicationConfiguration& rejected = service.current();
  service.revert();
  bind_fields(application);
  follow_swap(application, rejected);
}

bool create_dashboard(Application& application) {
  const configuration::ApplicationConfiguration& configuration =
      application.services.configuration.current();
  if (application.services.image_assets.package_readable()) {
    const std::size_t image_bytes = dashboard_composition::image_bytes_required(
        configuration, application.services.image_assets);
    const bool loaded =
        application.platform.image_memory.ensure(image_bytes) &&
        dashboard_composition::load_images(dashboard_composition::instance(), configuration,
                                           application.services.image_assets,
                                           application.platform.image_memory.bytes(),
                                           color_correction(application));
    hold_asset_memory(application);
    if (!loaded) {
      log::error(kTag, "Images could not be loaded for the new configuration");
      return false;
    }
  }
  return dashboard_composition::create(
      application.display, configuration, application.modules, dashboard_composition::instance(),
      application.services.telemetry_registry, application.services.telemetry_state,
      start_value_smoothing(application, configuration), track_map_service(application));
}

configuration::ValidationFailure apply_modules_document(
    Application& application, configuration::ConfigurationService& service) {
  if (module_composition::apply_modules(application.modules, service.current())) {
    return {};
  }
  log::error(kTag, "Applying peripherals failed; restoring the previous ones");
  revert(application, service);
  (void)module_composition::apply_modules(application.modules, service.current());
  return {.error = configuration::ValidationError::invalid_hardware};
}

configuration::ValidationFailure restore_dashboard(
    Application& application, configuration::ConfigurationService& service,
    const configuration::ApplicationConfiguration& previous,
    const configuration::ApplicationConfiguration& candidate) {
  log::error(kTag, "Applying configuration failed; restoring the previous one");
  revert(application, service);
  if (application.display.valid()) {
    dashboard_composition::destroy(dashboard_composition::instance());
    (void)module_composition::before_dashboard(application.modules, candidate, previous);
    (void)create_dashboard(application);
  }
  (void)module_composition::after_dashboard(application.modules, previous, true);
  return {.error = configuration::ValidationError::invalid_dashboard};
}

configuration::ValidationFailure apply_dashboard_document(
    Application& application, configuration::ConfigurationService& service,
    const configuration::ApplicationConfiguration& previous,
    const configuration::ApplicationConfiguration& candidate) {
  module_composition::Modules& modules = application.modules;
  bool rebuilt = false;
  if (application.display.valid() &&
      (dashboard_composition::rebinds_all(previous, candidate) ||
       !dashboard_composition::images_loaded(candidate, dashboard_composition::instance()) ||
       !dashboard_composition::apply_incremental(previous, candidate,
                                                 dashboard_composition::instance()))) {
    dashboard_composition::destroy(dashboard_composition::instance());
    const bool modules_started = module_composition::before_dashboard(modules, previous, candidate);
    if (!create_dashboard(application) || !modules_started) {
      return restore_dashboard(application, service, previous, candidate);
    }
    rebuilt = true;
  }
  if (application.display.valid()) {
    dashboard_composition::dismiss_startup_screen(candidate, false);
  }
  if (!module_composition::after_dashboard(modules, candidate, rebuilt)) {
    return restore_dashboard(application, service, previous, candidate);
  }
  return {};
}

configuration::ValidationFailure apply_document(
    Application& application, configuration::ConfigurationService& service,
    const configuration::ConfigurationDocument document,
    const configuration::ApplicationConfiguration& previous,
    const configuration::ApplicationConfiguration& candidate) {
  switch (document) {
    case configuration::ConfigurationDocument::protocol:
      return {};
    case configuration::ConfigurationDocument::modules:
      return apply_modules_document(application, service);
    case configuration::ConfigurationDocument::dashboard:
      return apply_dashboard_document(application, service, previous, candidate);
  }
  return {};
}

}

configuration::ValidationFailure apply_configuration(
    const configuration::ConfigurationDocument document,
    const std::span<const std::uint8_t> payload, void* const context) {
  auto& application = *static_cast<Application*>(context);
  configuration::ConfigurationService& service = application.services.configuration;

  const configuration::ValidationFailure staged = service.stage(document, payload);
  if (!staged.ok()) {
    return staged;
  }
  if (!dashboard_composition::fonts_available(service.staged(),
                                              dashboard_composition::instance())) {
    return {.error = configuration::ValidationError::invalid_widget,
            .path = {'f', 'o', 'n', 't', '\0'}};
  }
  if (!dashboard_composition::images_available(service.staged(), application.services.image_assets,
                                               dashboard_composition::instance())) {
    return {.error = configuration::ValidationError::invalid_widget,
            .path = {'i', 'm', 'a', 'g', 'e', '\0'}};
  }

  const configuration::ApplicationConfiguration& previous = service.current();
  const configuration::ApplicationConfiguration& candidate = service.staged();
  service.promote();
  bind_fields(application);
  const configuration::ValidationFailure applied =
      apply_document(application, service, document, previous, candidate);
  follow_swap(application, previous);
  return applied;
}

}
