#include <limits>
#include <utility>

#include "rgb_frames.hpp"
#include "rgb_leds.hpp"
#include "value_conditions.hpp"

namespace pitrig::rgb_leds {
namespace {

[[nodiscard]] bool holds_within(const configuration::ConditionOperator op, const double value,
                                const double threshold, const double margin) {
  switch (op) {
    case configuration::ConditionOperator::above:
      return value > threshold - margin;
    case configuration::ConditionOperator::at_or_above:
      return value >= threshold - margin;
    case configuration::ConditionOperator::below:
      return value < threshold + margin;
    case configuration::ConditionOperator::at_or_below:
      return value <= threshold + margin;
    default:
      return conditions::condition_holds(op, value, threshold);
  }
}

}

conditions::Watched RgbLeds::watched_value(const EffectBinding& binding) const {
  return binding.condition.valid() ? conditions::watch(reader_->read(binding.condition))
                                   : conditions::Watched{};
}

bool RgbLeds::gate_matches(const std::size_t output, const std::size_t index,
                           const std::uint64_t now_us) const {
  const configuration::LedEffect& effect = devices_[output]->effects[index];
  switch (effect.gate) {
    case configuration::LedGate::always:
      return true;
    case configuration::LedGate::telemetry_idle:
      return telemetry::silent_longer_than(*reader_, configuration::kTelemetryIdleMs * 1000ULL,
                                           now_us);
    case configuration::LedGate::conditions:
      break;
  }
  const std::size_t slot = output * kMaximumEffects + index;
  const conditions::Watched watched = watched_value(bindings_[slot]);
  const double margin = states_[slot].holding ? effect.hysteresis : 0.0;
  for (std::uint8_t rule = 0; rule < effect.condition_count; ++rule) {
    const configuration::ConditionOperator op = effect.conditions[rule].op;
    const bool holds = op == configuration::ConditionOperator::unavailable
                           ? !watched.present
                           : watched.number.has_value() &&
                                 holds_within(op, *watched.number, effect.conditions[rule].value,
                                              margin);
    if (holds) {
      return true;
    }
  }
  return false;
}

std::uint32_t RgbLeds::matching_gates(const std::size_t output, const std::uint64_t now_us) const {
  static_assert(kMaximumEffects <= std::numeric_limits<std::uint32_t>::digits);
  std::uint32_t matching = 0;
  for (std::size_t index = 0; index < devices_[output]->effect_count; ++index) {
    if (gate_matches(output, index, now_us)) {
      matching |= 1U << index;
    }
  }
  return matching;
}

std::uint32_t RgbLeds::settled_gates(const std::size_t output, const std::uint64_t now_us) const {
  std::int64_t arrival = reader_->last_arrival_us();
  std::uint32_t matching = matching_gates(output, now_us);
  while (reader_->last_arrival_us() != arrival) {
    arrival = reader_->last_arrival_us();
    const std::uint32_t before = std::exchange(matching, matching_gates(output, now_us));
    if (matching == before) {
      break;
    }
  }
  return matching;
}

bool RgbLeds::gate_holds(const std::size_t output, const std::size_t index, const bool matched,
                         const std::uint64_t now_us) {
  EffectState& state = states_[output * kMaximumEffects + index];
  if (matched) {
    if (!state.holding) {
      state.holding = true;
      state.started_us = now_us;
    }
    state.hold_until_us =
        now_us + static_cast<std::uint64_t>(devices_[output]->effects[index].hold_ms) * 1000;
    return true;
  }
  if (state.holding && now_us < state.hold_until_us) {
    return true;
  }
  state.holding = false;
  return false;
}

}
