#pragma once

#include <cstdint>
#include <optional>
#include <span>
#include <string>

#include "configuration_service.hpp"
#include "event_bus.hpp"
#include "font_asset_service.hpp"
#include "host_storage.hpp"
#include "image_asset_service.hpp"
#include "keys.hpp"
#include "lvgl.h"
#include "module_composition.hpp"
#include "simhub_protocol.hpp"
#include "telemetry_provider.hpp"
#include "telemetry_registry.hpp"
#include "telemetry_state.hpp"
#include "track_map.hpp"
#include "transport.hpp"
#include "value_smoothing.hpp"

namespace pitrig::host {

class SilentTransport final : public transport::ITransport {
 public:
  bool start(transport::DataHandler, void*) override { return true; }
  void stop() override {}
  bool write(std::span<const std::uint8_t>) override { return true; }
};

struct AlignedBuffer {
  std::uint8_t* bytes{};
  std::size_t size{};
};

[[nodiscard]] std::uint32_t lvgl_milliseconds();

class Board {
 public:
  explicit Board(const configuration::ValidationContext& profile, std::string name);

  [[nodiscard]] std::string save(configuration::ConfigurationDocument document,
                                 std::span<const std::uint8_t> payload);
  [[nodiscard]] std::string boot();
  [[nodiscard]] std::string apply(configuration::ConfigurationDocument document,
                                  std::span<const std::uint8_t> payload);
  [[nodiscard]] std::string rebuild_in_screen_change(configuration::ConfigurationDocument document,
                                                     std::span<const std::uint8_t> payload);
  void feed(std::span<const std::uint8_t> line);
  [[nodiscard]] std::string show(std::uint8_t screen, bool before_its_animation);
  void frames(int count, bool holding_animations = false);

  AssetStorage font_storage{font_assets::kStorageSize};
  AssetStorage image_storage{image_assets::kStorageSize};

 private:
  enum class ScreenChange : std::uint8_t { none, waiting, sliding };

  [[nodiscard]] bool start_service(configuration::ConfigurationService& service);
  [[nodiscard]] std::string load_assets();
  [[nodiscard]] std::string compose();
  [[nodiscard]] value_smoothing::Service* start_smoothing();
  [[nodiscard]] std::string recompose(const configuration::ApplicationConfiguration& previous,
                                      const configuration::ApplicationConfiguration& candidate);
  void create_display();
  [[nodiscard]] ScreenChange screen_change() const;

  configuration::ValidationContext profile_;
  std::string factory_document_;
  ConfigurationStorage configuration_storage_;
  Bytes record_buffer_;
  Bytes payload_buffer_;
  Bytes configuration_buffer_;
  std::optional<configuration::ConfigurationService> configuration_;
  font_assets::Service font_assets_;
  image_assets::Service image_assets_;
  events::EventBus event_bus_;
  telemetry::TelemetryStateService telemetry_state_;
  telemetry::TelemetryRegistry telemetry_registry_{telemetry_state_};
  telemetry::TelemetryProvider telemetry_provider_{telemetry_state_, event_bus_};
  protocols::SimHubProtocol protocol_{telemetry_registry_};
  value_smoothing::Service value_smoothing_{telemetry_state_, event_bus_};
  track_map::Service track_map_{telemetry_registry_, telemetry_state_, event_bus_};
  module_composition::Modules modules_;
  keys::Keys keys_;
  SilentTransport transport_;
  Bytes telemetry_memory_;
  Bytes registry_memory_;
  Bytes smoothing_memory_;
  Bytes track_map_memory_;
  Bytes font_memory_;
  Bytes image_memory_;
  AlignedBuffer draw_buffer_;
  lv_display_t* display_{};
  bool rebuilt_{};
};

}
