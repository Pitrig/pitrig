#include "communication_composition.hpp"

#include <array>

#include "configuration_service.hpp"
#include "firmware_update_service.hpp"
#include "font_asset_service.hpp"
#include "logger.hpp"
#include "telemetry_provider.hpp"
#include "transport.hpp"

namespace pitrig::communication {
namespace {

constexpr char kTag[] = "communication";

}

Composition::Composition(const telemetry::ITelemetryRegistry& registry) : link_(registry) {}

Composition::~Composition() { stop(); }

bool Composition::start(configuration::ConfigurationService& configuration,
                        firmware_update::Service& firmware_update,
                        font_assets::Service& font_assets, image_assets::Service& image_assets,
                        telemetry::TelemetryProvider& telemetry, transport::ITransport& transport,
                        const configuration::RebootHandler reboot_handler,
                        const configuration::ConfigurationControl::ApplyHandler apply_handler,
                        const configuration::ConfigurationControl::OfferHandler offer_handler,
                        void* const handler_context, const std::span<std::uint8_t> control_io_buffer,
                        const std::span<std::uint8_t> busy_line_buffer,
                        const std::span<std::uint8_t> upload_frame_buffer,
                        const std::span<char> upload_reply_buffer, const Surface surface) {
  if (started_) {
    log::error(kTag, "Communication is already running");
    return false;
  }
  if (busy_line_buffer.size() < Router::kBusyLineBufferSize ||
      upload_frame_buffer.size() < asset_control::kMaximumFrameSize) {
    log::error(kTag, "Communication was given no usable link");
    return false;
  }
  upload_frame_ = upload_frame_buffer.first(asset_control::kMaximumFrameSize);
  const bool full = surface == Surface::full;
  if (!configuration_control_.initialize(configuration, reboot_handler, handler_context,
                                         apply_handler, handler_context, offer_handler,
                                         handler_context, control_io_buffer)) {
    log::error(kTag, "Failed to start configuration control task");
    return false;
  }
  if ((full && !font_asset_control_.initialize(font_assets, binary_claim_, upload_frame_,
                                                asset_worker_)) ||
      (full && !image_asset_control_.initialize(image_assets, binary_claim_, upload_frame_,
                                                 asset_worker_)) ||
      !firmware_update_control_.initialize(firmware_update, binary_claim_, upload_frame_,
                                           asset_worker_) ||
      !asset_worker_.start(upload_reply_buffer)) {
    log::error(kTag, "Failed to start asset upload task");
    stop_uploads();
    configuration_control_.stop();
    return false;
  }
  const std::array<const binary_session::Session*, 3> sessions{
      full ? &font_asset_control_.session() : nullptr,
      full ? &image_asset_control_.session() : nullptr, &firmware_update_control_.session()};

  telemetry_ = full ? &telemetry : nullptr;
  link_.owner = this;
  link_.transport = &transport;
  link_.router.initialize(configuration_control_, binary_claim_, sessions,
                          full ? &receive_telemetry_line : nullptr, &link_, busy_line_buffer,
                          transport);
  if (!transport.start(&receive_transport_data, &link_)) {
    log::error(kTag, "Failed to start telemetry transport");
    stop();
    return false;
  }
  started_ = true;
  if (!full) {
    mark_composed();
  }
  return true;
}

void Composition::mark_composed() {
  configuration_control_.mark_composed();
  binary_claim_.open();
}

void Composition::hold_asset_memory(const std::size_t font_bytes, const std::size_t image_bytes) {
  configuration_control_.hold_asset_memory(font_bytes, image_bytes);
}

void Composition::stop() {
  if (started_ && link_.transport != nullptr) {
    link_.transport->stop();
  }
  link_.router.reset();
  link_.transport = nullptr;
  link_.owner = nullptr;
  stop_uploads();
  configuration_control_.stop();
  telemetry_ = nullptr;
  started_ = false;
}

void Composition::stop_uploads() {
  asset_worker_.stop();
  firmware_update_control_.stop();
  image_asset_control_.stop();
  font_asset_control_.stop();
}

void Composition::submit_update(const telemetry::TelemetryUpdate& update, void* const context) {
  auto& composition = *static_cast<Composition*>(context);
  if (composition.telemetry_ != nullptr) {
    composition.telemetry_->submit(update);
  }
}

void Composition::receive_telemetry_line(const std::span<const std::uint8_t> line,
                                         void* const context) {
  auto& link = *static_cast<Link*>(context);
  link.protocol.consume_line(line, &submit_update, link.owner);
}

void Composition::receive_transport_data(const std::span<const std::uint8_t> data,
                                         void* const context) {
  static_cast<Link*>(context)->router.consume(data);
}

void Composition::request_brightness(const std::uint8_t percent) {
  configuration_control_.request_brightness(percent);
}

std::uint8_t Composition::display_brightness() const {
  return configuration_control_.display_brightness();
}

bool Composition::host_busy() const {
  constexpr std::uint32_t kHostQuietMs = 15'000;
  return binary_claim_.claimed() || configuration_control_.wrote_within(kHostQuietMs);
}

}
