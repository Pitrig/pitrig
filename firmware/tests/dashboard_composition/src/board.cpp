#include "board.hpp"

#include <atomic>
#include <chrono>
#include <cstdlib>
#include <iostream>
#include <thread>
#include <utility>

#include "dashboard_composition.hpp"
#include "dashboard_target.hpp"
#include "esp_lvgl_port.h"
#include "outcome_text.hpp"

namespace pitrig::host {
namespace {

namespace composition = dashboard_composition;
using configuration::ConfigurationService;

constexpr std::uint32_t kFrameMilliseconds = 5;
constexpr auto kFramePeriod = std::chrono::milliseconds(kFrameMilliseconds);

std::atomic<std::uint32_t> lvgl_clock{0};

void submit(const telemetry::TelemetryUpdate& update, void* const context) {
  static_cast<telemetry::TelemetryProvider*>(context)->submit(update);
}

std::uint8_t display_percent(void* const context) {
  return static_cast<ConfigurationService*>(context)->settings().display_brightness;
}

void store_display_percent(const std::uint8_t percent, void* const context) {
  (void)static_cast<ConfigurationService*>(context)->save_settings(
      {.display_brightness = percent});
}

}

std::uint32_t lvgl_milliseconds() { return lvgl_clock.load(); }

Board::Board(const configuration::ValidationContext& profile, std::string name)
    : profile_(profile), factory_document_(R"({"board":")" + std::move(name) + R"("})") {
  record_buffer_.resize(ConfigurationService::kRecordBufferSize);
  payload_buffer_.resize(ConfigurationService::kPayloadBufferSize);
  configuration_buffer_.resize(ConfigurationService::kConfigurationBufferSize);
  configuration_.emplace();
  if (!start_service(*configuration_)) {
    std::abort();
  }
}

bool Board::start_service(ConfigurationService& service) {
  const std::span<const std::uint8_t> factory_payload(
      reinterpret_cast<const std::uint8_t*>(factory_document_.data()), factory_document_.size());
  ConfigurationService::FactoryPayloads factory{};
  factory.fill(factory_payload);
  return service.initialize(configuration_storage_, profile_, factory, record_buffer_,
                            payload_buffer_, configuration_buffer_,
                            ConfigurationService::all_stored_documents());
}

std::string Board::save(const configuration::ConfigurationDocument document,
                        const std::span<const std::uint8_t> payload) {
  const ConfigurationService::SaveOutcome outcome = configuration_->save(document, payload);
  if (outcome.ok()) {
    return {};
  }
  return outcome.storage_failed ? "storage failed" : failure_text(outcome.failure);
}

std::string Board::boot() {
  configuration_.emplace();
  if (!start_service(*configuration_)) {
    return "the configuration did not start";
  }
  const configuration::ConfigurationStatus started = configuration_->status();
  for (std::size_t index = 0; index < configuration::kConfigurationDocumentCount; ++index) {
    const auto document = static_cast<configuration::ConfigurationDocument>(index);
    const configuration::DocumentStatus& status = started.of(document);
    if (status.outcome != configuration::DocumentOutcome::valid &&
        status.outcome != configuration::DocumentOutcome::absent) {
      return std::string(configuration::document_outcome_name(status.outcome)) + " " +
             failure_text(status.failure);
    }
  }
  telemetry_memory_.resize(telemetry::TelemetryStateService::kStorageBytes);
  registry_memory_.resize(telemetry::TelemetryRegistry::kStorageBytes);
  if (!telemetry_state_.attach(telemetry_memory_) || !telemetry_registry_.attach(registry_memory_) ||
      !telemetry_registry_.assign(configuration_->current())) {
    return "telemetry storage is unavailable";
  }
  create_display();
  if (!composition::show_startup_screen(display::Handle{display_}, configuration_->current())) {
    std::cerr << "W pitrig: Startup screen is unavailable for this display\n";
  }
  (void)font_assets_.initialize(font_storage);
  (void)image_assets_.initialize(image_storage);
  if (std::string failed = load_assets(); !failed.empty()) {
    return failed;
  }
  std::string failed = compose();
  if (failed.empty()) {
    composition::dismiss_startup_screen(configuration_->current(), false);
  }
  return failed;
}

std::string Board::load_assets() {
  const configuration::ApplicationConfiguration& configuration = configuration_->current();
  const std::size_t face_bytes = font_assets_.face_bytes_total();
  if (face_bytes > 0) {
    font_memory_.resize(face_bytes);
    if (!composition::load_fonts(composition::instance(), font_assets_, font_memory_)) {
      return "font faces could not be loaded";
    }
  }
  const std::size_t image_bytes = composition::image_bytes_required(configuration, image_assets_);
  if (image_bytes > 0) {
    image_memory_.resize(image_bytes);
    if (!composition::load_images(composition::instance(), configuration, image_assets_,
                                  image_memory_, nullptr)) {
      return "images could not be loaded";
    }
  }
  return {};
}

value_smoothing::Service* Board::start_smoothing() {
  (void)value_smoothing_.start(configuration_->current().dashboard.smoothing);
  return value_smoothing_.attached() ? &value_smoothing_ : nullptr;
}

std::string Board::compose() {
  smoothing_memory_.resize(value_smoothing::Service::kStorageBytes);
  track_map_memory_.resize(track_map::Service::kStorageBytes);
  (void)value_smoothing_.attach(smoothing_memory_);
  (void)(track_map_.attach(track_map_memory_) && track_map_.start());
  controls::DashboardTarget* const target = composition::control_target();
  if (target == nullptr) {
    return "the controls target did not start";
  }
  const module_composition::Services services{
      .event_bus = &event_bus_,
      .registry = &telemetry_registry_,
      .reader = &telemetry_state_,
      .settings = {.display_percent = &display_percent,
                   .store_display_percent = &store_display_percent,
                   .context = &*configuration_},
      .dashboard = target,
      .keys = &keys_,
  };
  if (!module_composition::start(modules_, services, configuration_->current())) {
    return "one or more configured modules failed to start";
  }
  if (!composition::create(display::Handle{display_}, configuration_->current(), modules_,
                           composition::instance(), telemetry_registry_, telemetry_state_,
                           start_smoothing(), track_map_.active() ? &track_map_ : nullptr)) {
    return "dashboard composition is incomplete";
  }
  if (!composition::start_render_trigger(composition::instance(), event_bus_)) {
    return "the render trigger did not start";
  }
  return {};
}

std::string Board::apply(const configuration::ConfigurationDocument document,
                         const std::span<const std::uint8_t> payload) {
  if (document != configuration::ConfigurationDocument::dashboard) {
    return "this composer applies only the dashboard document";
  }
  ConfigurationService& service = *configuration_;
  if (const configuration::ValidationFailure staged = service.stage(document, payload);
      !staged.ok()) {
    return failure_text(staged);
  }
  if (!composition::fonts_available(service.staged(), composition::instance())) {
    return "invalid_widget path=font";
  }
  if (!composition::images_available(service.staged(), image_assets_, composition::instance())) {
    return "invalid_widget path=image";
  }
  const configuration::ApplicationConfiguration& previous = service.current();
  const configuration::ApplicationConfiguration& candidate = service.staged();
  service.promote();
  if (!telemetry_registry_.assign(service.current())) {
    std::cerr << "E pitrig: Telemetry fields could not be bound for the configuration\n";
  }
  std::string failed = recompose(previous, candidate);
  composition::follow_configuration(previous, service.current(), composition::instance());
  return failed;
}

std::string Board::recompose(const configuration::ApplicationConfiguration& previous,
                             const configuration::ApplicationConfiguration& candidate) {
  rebuilt_ = false;
  if (!composition::rebinds_all(previous, candidate) &&
      composition::images_loaded(candidate, composition::instance()) &&
      composition::apply_incremental(previous, candidate, composition::instance())) {
    composition::dismiss_startup_screen(candidate, false);
    return module_composition::after_dashboard(modules_, candidate, false) ? ""
                                                                           : "invalid_dashboard";
  }
  composition::destroy(composition::instance());
  rebuilt_ = true;
  if (screen_change() != ScreenChange::none) {
    return "a screen change still points at the released screens";
  }
  if (!module_composition::before_dashboard(modules_, previous, candidate)) {
    return "the lap timer did not restart";
  }
  if (image_assets_.package_readable()) {
    const std::size_t image_bytes = composition::image_bytes_required(candidate, image_assets_);
    image_memory_.resize(image_bytes);
    if (!composition::load_images(composition::instance(), candidate, image_assets_, image_memory_,
                                  nullptr)) {
      return "images could not be loaded for the new configuration";
    }
  }
  if (!composition::create(display::Handle{display_}, candidate, modules_,
                           composition::instance(), telemetry_registry_, telemetry_state_,
                           start_smoothing(), track_map_.active() ? &track_map_ : nullptr)) {
    return "invalid_dashboard";
  }
  composition::dismiss_startup_screen(candidate, false);
  return module_composition::after_dashboard(modules_, candidate, true) ? ""
                                                                        : "invalid_dashboard";
}

void Board::feed(const std::span<const std::uint8_t> line) {
  protocol_.consume_line(line, &submit, &telemetry_provider_);
}

void Board::frames(const int count, const bool holding_animations) {
  for (int frame = 0; frame < count; ++frame) {
    lvgl_clock.fetch_add(kFrameMilliseconds);
    if (lvgl_port_lock(0)) {
      if (holding_animations) {
        lv_timer_reset(lv_anim_get_timer());
      }
      (void)lv_timer_handler();
      lvgl_port_unlock();
    }
    std::this_thread::sleep_for(kFramePeriod);
  }
}

}
