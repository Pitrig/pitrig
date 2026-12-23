#include "configuration_control.hpp"

#include <algorithm>

#include "control_protocol_generated.hpp"
#include "logger.hpp"
#include "pitrig_features.hpp"
#include "transport.hpp"
#if PITRIG_DEBUG
#include "performance.hpp"
#endif

namespace pitrig::configuration {

ConfigurationControl::~ConfigurationControl() { stop(); }

bool ConfigurationControl::initialize(ConfigurationService& service,
                                      const RebootHandler reboot_handler,
                                      void* const reboot_context, const ApplyHandler apply_handler,
                                      void* const apply_context, const OfferHandler offer_handler,
                                      void* const offer_context,
                                      const std::span<std::uint8_t> io_buffer) {
  if (task_ != nullptr || io_buffer.size() < kIoBufferSize) {
    return false;
  }
  io_buffer_ = io_buffer.first(kIoBufferSize);
  service_ = &service;
  reboot_handler_ = reboot_handler;
  reboot_context_ = reboot_context;
  apply_handler_ = apply_handler;
  apply_context_ = apply_context;
  offer_handler_ = offer_handler;
  offer_context_ = offer_context;
  request_state_.store(RequestState::idle, std::memory_order_relaxed);
  if (composed_ == nullptr) {
    composed_ = xEventGroupCreateStatic(&composed_storage_);
  }
  if (composed_ != nullptr) {
    (void)xEventGroupClearBits(composed_, kComposedBit);
  }
  task_ = xTaskCreateStaticPinnedToCore(&ConfigurationControl::task_entry, "configuration_control",
                                        task_stack_.size(), this, kTaskPriority, task_stack_.data(),
                                        &task_state_, PITRIG_COMMUNICATION_CORE);
  if (task_ != nullptr) {
#if PITRIG_DEBUG
    performance::register_task(performance::TaskMetric::configuration_control, task_);
#endif
  } else {
    stop();
  }
  return task_ != nullptr;
}

void ConfigurationControl::mark_composed() {
  if (composed_ != nullptr) {
    (void)xEventGroupSetBits(composed_, kComposedBit);
  }
}

void ConfigurationControl::hold_asset_memory(const std::size_t font_bytes,
                                             const std::size_t image_bytes) {
  font_memory_.store(font_bytes, std::memory_order_relaxed);
  image_memory_.store(image_bytes, std::memory_order_relaxed);
}

bool ConfigurationControl::await_composition() {
  if (composed_ == nullptr) {
    return true;
  }
  const EventBits_t bits = xEventGroupWaitBits(composed_, kComposedBit, pdFALSE, pdTRUE,
                                               pdMS_TO_TICKS(kCompositionWaitMs));
  return (bits & kComposedBit) != 0;
}

void ConfigurationControl::stop() {
  if (task_ != nullptr) {
#if PITRIG_DEBUG
    performance::unregister_task(performance::TaskMetric::configuration_control);
#endif
    vTaskDelete(task_);
    task_ = nullptr;
  }
  if (composed_ != nullptr) {
    (void)xEventGroupClearBits(composed_, kComposedBit);
  }
  request_state_.store(RequestState::idle, std::memory_order_release);
  request_size_ = 0;
  service_ = nullptr;
  reply_ = nullptr;
  reboot_handler_ = nullptr;
  reboot_context_ = nullptr;
  apply_handler_ = nullptr;
  apply_context_ = nullptr;
  offer_handler_ = nullptr;
  offer_context_ = nullptr;
  io_buffer_ = {};
}

void ConfigurationControl::consume(const std::span<const std::uint8_t> line,
                                   transport::ITransport& reply) {
  if (service_ == nullptr || task_ == nullptr || line.size() > io_buffer_.size() ||
      line.size() < protocol::kControlPrefix.size() ||
      !std::equal(protocol::kControlPrefix.begin(), protocol::kControlPrefix.end(),
                  line.begin())) {
    return;
  }
  RequestState expected = RequestState::idle;
  if (!request_state_.compare_exchange_strong(
          expected, RequestState::writing, std::memory_order_acquire, std::memory_order_relaxed)) {
    answer_while_busy(line, reply);
    return;
  }
  std::copy(line.begin(), line.end(), io_buffer_.begin());
  request_size_ = line.size();
  reply_ = &reply;
  request_state_.store(RequestState::ready, std::memory_order_release);
  xTaskNotifyGive(task_);
}

std::span<std::uint8_t> ConfigurationControl::reserve_line() {
  RequestState expected = RequestState::idle;
  if (service_ == nullptr || task_ == nullptr ||
      !request_state_.compare_exchange_strong(expected, RequestState::writing,
                                              std::memory_order_acquire,
                                              std::memory_order_relaxed)) {
    return {};
  }
  return io_buffer_;
}

void ConfigurationControl::submit_line(const std::size_t size, transport::ITransport& reply) {
  if (request_state_.load(std::memory_order_acquire) != RequestState::writing) {
    return;
  }
  request_size_ = size;
  reply_ = &reply;
  request_state_.store(RequestState::ready, std::memory_order_release);
  xTaskNotifyGive(task_);
}

void ConfigurationControl::release_line() {
  RequestState expected = RequestState::writing;
  (void)request_state_.compare_exchange_strong(expected, RequestState::idle,
                                               std::memory_order_release,
                                               std::memory_order_relaxed);
}

void ConfigurationControl::answer_while_busy(const std::span<const std::uint8_t> line,
                                             transport::ITransport& reply) {
  constexpr std::string_view kReboot = "REBOOT";
  const std::span<const std::uint8_t> command = line.subspan(protocol::kControlPrefix.size());
  if (command.size() != kReboot.size() ||
      !std::equal(kReboot.begin(), kReboot.end(), command.begin())) {
    (void)write_text(reply, PITRIG_CONTROL_PREFIX "ERR:busy\n");
    return;
  }
  store_brightness();
  (void)write_text(reply, PITRIG_CONTROL_PREFIX "OK:REBOOTING\n");
  if (reboot_handler_ != nullptr) {
    reboot_handler_(reboot_context_);
  }
}

void ConfigurationControl::task_entry(void* const context) {
  static_cast<ConfigurationControl*>(context)->process();
}

void ConfigurationControl::request_brightness(const std::uint8_t percent) {
  requested_brightness_.store(percent, std::memory_order_release);
  if (task_ != nullptr) {
    xTaskNotifyGive(task_);
  }
}

std::uint8_t ConfigurationControl::display_brightness() const {
  const std::uint16_t requested = requested_brightness_.load(std::memory_order_acquire);
  if (requested != kNoBrightness) {
    return static_cast<std::uint8_t>(requested);
  }
  return service_ == nullptr ? kMaximumDisplayBrightness : service_->settings().display_brightness;
}

void ConfigurationControl::store_brightness() {
  const std::uint16_t requested =
      requested_brightness_.exchange(kNoBrightness, std::memory_order_acq_rel);
  if (requested == kNoBrightness || service_ == nullptr) {
    return;
  }
  if (!service_->save_settings({.display_brightness = static_cast<std::uint8_t>(requested)})) {
    log::warn("configuration", "Display brightness could not be stored");
  }
}

void ConfigurationControl::process() {
  while (true) {
    (void)ulTaskNotifyTake(pdTRUE, portMAX_DELAY);
    store_brightness();
    if (request_state_.load(std::memory_order_acquire) != RequestState::ready) {
      continue;
    }
    handle(std::span<const std::uint8_t>(io_buffer_.data(), request_size_));
    request_state_.store(RequestState::idle, std::memory_order_release);
    store_brightness();
  }
}

}
