#pragma once

#include <cstddef>
#include <optional>
#include <span>
#include <string_view>

#include "communication_composition.hpp"
#include "configuration_service.hpp"
#include "display_color.hpp"
#include "display_handle.hpp"
#include "event_bus.hpp"
#include "external_memory_buffer.hpp"
#include "firmware_update_service.hpp"
#include "font_asset_service.hpp"
#include "image_asset_service.hpp"
#include "keys.hpp"
#include "module_composition.hpp"
#include "nvs_config_storage.hpp"
#include "partition_asset_storage.hpp"
#include "telemetry_provider.hpp"
#include "telemetry_registry.hpp"
#include "telemetry_state.hpp"
#include "telemetry_transport_composition.hpp"
#include "track_map.hpp"
#include "value_smoothing.hpp"

namespace pitrig {

struct PlatformAdapters {
  configuration::NvsConfigurationStorage configuration_storage;
  platform::PartitionStorage font_asset_storage{"font_assets", font_assets::kStorageSize};
  platform::PartitionStorage image_asset_storage{"image_assets", image_assets::kStorageSize};
  transport::TelemetryComposition telemetry_transport;
  platform::ExternalMemoryBuffer configuration_memory;
  platform::ExternalMemoryBuffer font_memory;
  platform::ExternalMemoryBuffer image_memory;
  platform::ExternalMemoryBuffer smoothing_memory;
  platform::ExternalMemoryBuffer telemetry_memory;
  platform::ExternalMemoryBuffer telemetry_registry_memory;
  platform::ExternalMemoryBuffer track_map_memory;
};

struct ApplicationServices {
  configuration::ConfigurationService configuration;
  firmware_update::Service firmware_update;
  font_assets::Service font_assets;
  image_assets::Service image_assets;
  events::EventBus event_bus;
  telemetry::TelemetryStateService telemetry_state;
  telemetry::TelemetryRegistry telemetry_registry{telemetry_state};
  telemetry::TelemetryProvider telemetry_provider{telemetry_state, event_bus};
  value_smoothing::Service value_smoothing{telemetry_state, event_bus};
  track_map::Service track_map{telemetry_registry, telemetry_state, event_bus};
};

struct Application {
  PlatformAdapters platform;
  ApplicationServices services;
  module_composition::Modules modules;
  communication::Composition communication{services.telemetry_registry};
  keys::Keys keys;
  display::Handle display{};
  transport::ITransport* telemetry_transport{};
  std::optional<display_color::Correction> color_correction;
};

struct ConfigurationBuffers {
  std::span<std::uint8_t> record;
  std::span<std::uint8_t> current_payloads;
  std::span<std::uint8_t> control_io;
  std::span<std::uint8_t> busy_line;
  std::span<std::uint8_t> configuration;
  std::span<std::uint8_t> upload_frame;
  std::span<char> upload_reply;
};

[[nodiscard]] value_smoothing::Service* start_value_smoothing(
    Application& application, const configuration::ApplicationConfiguration& configuration);

[[nodiscard]] track_map::Service* track_map_service(Application& application);

[[nodiscard]] display_color::Correction* color_correction(Application& application);

void hold_asset_memory(Application& application);

void reboot(void* context);

configuration::ValidationFailure apply_configuration(configuration::ConfigurationDocument document,
                                                     std::span<const std::uint8_t> payload,
                                                     void* context);

bool offer_firmware(std::string_view version, void* context);

}
