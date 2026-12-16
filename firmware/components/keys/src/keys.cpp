#include "keys.hpp"

#include "esp_timer.h"
#include "input_driver.hpp"

namespace pitrig::keys {
namespace {

constexpr std::uint64_t kSamplePeriodUs = 5'000;

}

Keys::~Keys() {
  if (timer_ != nullptr) {
    (void)esp_timer_stop(timer_);
    (void)esp_timer_delete(timer_);
  }
}

bool Keys::start(const input::driver::Driver& driver, const bool turned, const Listener listener,
                 void* const context) {
  if (timer_ != nullptr) {
    return true;
  }
  const input::driver::Keys& keys = driver.keys;
  if (keys.count == 0 || keys.read == nullptr ||
      (keys.start != nullptr && !keys.start(driver.context))) {
    return false;
  }
  read_ = keys.read;
  read_context_ = driver.context;
  turned_ = turned;
  listener_ = listener;
  context_ = context;
  const esp_timer_create_args_t arguments{
      .callback = &Keys::tick,
      .arg = this,
      .dispatch_method = ESP_TIMER_TASK,
      .name = "keys",
      .skip_unhandled_events = true,
  };
  esp_timer_handle_t timer = nullptr;
  if (esp_timer_create(&arguments, &timer) != ESP_OK) {
    return false;
  }
  if (esp_timer_start_periodic(timer, kSamplePeriodUs) != ESP_OK) {
    (void)esp_timer_delete(timer);
    return false;
  }
  timer_ = timer;
  return true;
}

void Keys::tick(void* const context) { static_cast<Keys*>(context)->sample(); }

void Keys::sample() {
  const std::uint32_t raw = read_(read_context_, turned_);
  if (raw != seen_) {
    seen_ = raw;
    return;
  }
  held_.store(raw, std::memory_order_relaxed);
  if (raw != delivered_ && listener_ != nullptr && listener_(raw, context_)) {
    delivered_ = raw;
  }
}

}
