#include "value_smoothing.hpp"

#include <algorithm>
#include <atomic>
#include <cstdint>
#include <memory>

#include "esp_timer.h"
#include "sample_period.hpp"
#include "telemetry_events.hpp"
#include "telemetry_seqlock.hpp"
#include "value_conditions.hpp"

namespace pitrig::value_smoothing {
namespace {

constexpr std::int64_t kPredictionHoldPeriods = 3;

void clear_motion(Follower& follower) {
  const std::uint32_t sequence = follower.sequence.load(std::memory_order_relaxed);
  follower.sequence.store(sequence + 1, std::memory_order_relaxed);
  std::atomic_thread_fence(std::memory_order_seq_cst);
  follower.from = 0.0F;
  follower.to = 0.0F;
  follower.velocity_per_us = 0.0F;
  follower.segment_start_us = 0;
  follower.last_sample_us = 0;
  follower.revision = 0;
  follower.period_us = 0;
  follower.available = false;
  follower.sampled = false;
  std::atomic_thread_fence(std::memory_order_seq_cst);
  follower.sequence.store(sequence + 2, std::memory_order_release);
}

}

Service::Service(const telemetry::ITelemetryReader& telemetry, events::EventBus& event_bus)
    : telemetry_(telemetry), event_bus_(event_bus) {}

Service::~Service() { stop(); }

bool Service::attach(const std::span<std::uint8_t> storage) {
  const auto address = reinterpret_cast<std::uintptr_t>(storage.data());
  const std::uintptr_t aligned = (address + alignof(Follower) - 1) & ~(alignof(Follower) - 1);
  const std::size_t needed = sizeof(Follower) * telemetry::kMaximumFields + (aligned - address);
  if (!followers_.empty() || storage.size() < needed) {
    return false;
  }
  auto* const followers = reinterpret_cast<Follower*>(aligned);
  for (std::size_t index = 0; index < telemetry::kMaximumFields; ++index) {
    Follower& follower = *std::construct_at(followers + index);
    follower.owner = this;
    follower.handle.index = static_cast<std::uint16_t>(index);
  }
  followers_ = {followers, telemetry::kMaximumFields};
  return true;
}

bool Service::start(const configuration::ValueSmoothing policy) {
  stop();
  policy_.store(policy, std::memory_order_relaxed);
  return policy == configuration::ValueSmoothing::off || subscribe();
}

bool Service::subscribe() {
  if (followers_.empty()) {
    return false;
  }
  if (!subscription_.valid) {
    subscription_ = event_bus_.subscribe(telemetry::kTelemetryUpdatedEvent,
                                         &Service::on_telemetry_updated, this);
  }
  return subscription_.valid;
}

void Service::stop() {
  if (subscription_.valid) {
    event_bus_.unsubscribe(subscription_);
  }
  subscription_ = {};
  for (Follower& follower : followers_) {
    follower.armed.store(false, std::memory_order_relaxed);
  }
}

Follower* Service::follow(const telemetry::Handle handle) {
  if (policy_.load(std::memory_order_relaxed) == configuration::ValueSmoothing::off ||
      !active()) {
    return nullptr;
  }
  return arm(handle);
}

Follower* Service::follow_always(const telemetry::Handle handle) {
  return subscribe() ? arm(handle) : nullptr;
}

Follower* Service::arm(const telemetry::Handle handle) {
  if (!handle.valid() || handle.index >= followers_.size() ||
      handle.type == telemetry::ValueType::boolean) {
    return nullptr;
  }
  Follower& follower = followers_[handle.index];
  if (follower.armed.load(std::memory_order_acquire) && follower.handle == handle) {
    return &follower;
  }
  follower.armed.store(false, std::memory_order_release);
  follower.handle = handle;
  clear_motion(follower);
  follower.armed.store(true, std::memory_order_release);
  return &follower;
}

Service::Motion Service::snapshot(const Follower& follower) {
  return telemetry::seqlock_read(follower.sequence, [&follower] {
    return Motion{
        .from = follower.from,
        .to = follower.to,
        .velocity_per_us = follower.velocity_per_us,
        .segment_start_us = follower.segment_start_us,
        .revision = follower.revision,
        .period_us = follower.period_us,
        .available = follower.available,
        .sampled = follower.sampled,
    };
  });
}

float Service::shown(const Motion& motion, const std::int64_t now_us) const {
  if (motion.period_us == 0) {
    return motion.to;
  }
  const auto period = static_cast<std::int64_t>(motion.period_us);
  const std::int64_t age = std::max<std::int64_t>(now_us - motion.segment_start_us, 0);
  const std::int64_t elapsed = std::min(age, period);
  const float progress = static_cast<float>(elapsed) / static_cast<float>(period);
  float target = motion.to;
  if (policy_.load(std::memory_order_relaxed) == configuration::ValueSmoothing::predict) {
    const std::int64_t returned =
        std::clamp<std::int64_t>(age - period * kPredictionHoldPeriods, 0, period);
    target += motion.velocity_per_us * static_cast<float>(elapsed - returned);
  }
  return motion.from + (target - motion.from) * progress;
}

void Service::sample(Follower& follower, const std::optional<double> numeric,
                     const std::uint64_t revision, const std::int64_t now_us) const {
  const std::uint32_t sequence = follower.sequence.load(std::memory_order_relaxed);
  follower.sequence.store(sequence + 1, std::memory_order_relaxed);
  std::atomic_thread_fence(std::memory_order_seq_cst);
  if (!numeric.has_value()) {
    follower.from = follower.to;
    follower.velocity_per_us = 0.0F;
    follower.period_us = 0;
    follower.available = false;
  } else {
    const auto value = static_cast<float>(*numeric);
    const std::int64_t gap_us = now_us - follower.last_sample_us;
    const bool continuous =
        follower.sampled && follower.available && gap_us > 0 && gap_us <= kMaximumPeriodUs;
    if (continuous) {
      follower.from = shown(
          {
              .from = follower.from,
              .to = follower.to,
              .velocity_per_us = follower.velocity_per_us,
              .segment_start_us = follower.segment_start_us,
              .period_us = follower.period_us,
          },
          now_us);
      follower.period_us = blend_period(follower.period_us, gap_us);
      follower.velocity_per_us =
          (value - follower.to) /
          static_cast<float>(std::max<std::int64_t>(gap_us, follower.period_us));
    } else {
      follower.from = value;
      follower.period_us = 0;
      follower.velocity_per_us = 0.0F;
    }
    follower.to = value;
    follower.segment_start_us = now_us;
    follower.last_sample_us = now_us;
    follower.available = true;
  }
  follower.sampled = true;
  follower.revision = revision;
  std::atomic_thread_fence(std::memory_order_seq_cst);
  follower.sequence.store(sequence + 2, std::memory_order_release);
}

void Service::on_telemetry_updated(const events::Event& event, void* const context) {
  auto& service = *static_cast<Service*>(context);
  if (event.payload == nullptr || event.payload_size != sizeof(telemetry::TelemetryUpdated)) {
    return;
  }
  const auto& update = *static_cast<const telemetry::TelemetryUpdated*>(event.payload);
  if (update.handle.index >= service.followers_.size()) {
    return;
  }
  Follower& follower = service.followers_[update.handle.index];
  if (!follower.armed.load(std::memory_order_acquire) || !(follower.handle == update.handle)) {
    return;
  }
  const telemetry::TelemetryRead value = service.telemetry_.read(follower.handle);
  service.sample(follower, conditions::condition_value(value), value.revision,
                 esp_timer_get_time());
}

telemetry::TelemetryRead Service::read(void* const context) {
  if (context == nullptr) {
    return {};
  }
  const auto& follower = *static_cast<const Follower*>(context);
  const Motion motion = snapshot(follower);
  if (!motion.sampled) {
    return follower.owner->telemetry_.read(follower.handle);
  }
  telemetry::TelemetryRead result{
      .handle = {.index = follower.handle.index,
                 .type = telemetry::ValueType::float32,
                 .generation = follower.handle.generation},
      .revision = motion.revision,
      .available = motion.available,
  };
  result.value.typed.float32_value = follower.owner->shown(motion, esp_timer_get_time());
  return result;
}

}
