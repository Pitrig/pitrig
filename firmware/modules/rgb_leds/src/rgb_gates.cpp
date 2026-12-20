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

bool RgbLeds::gate_holds(const std::size_t output, const std::size_t index,
                         const conditions::Watched& watched, const std::uint64_t now_us) {
  const configuration::LedEffect& effect = devices_[output]->effects[index];
  EffectState& state = states_[output * kMaximumEffects + index];
  bool matched = true;

  switch (effect.gate) {
    case configuration::LedGate::always:
      break;
    case configuration::LedGate::telemetry_idle: {
      const auto last = static_cast<std::uint64_t>(reader_->last_arrival_us());
      matched = last == 0 ||
                (now_us > last && now_us - last > configuration::kTelemetryIdleMs * 1000ULL);
      break;
    }
    case configuration::LedGate::conditions: {
      matched = false;
      const double margin = state.holding ? effect.hysteresis : 0.0;
      for (std::uint8_t rule = 0; rule < effect.condition_count; ++rule) {
        const configuration::ConditionOperator op = effect.conditions[rule].op;
        const bool holds =
            op == configuration::ConditionOperator::unavailable
                ? !watched.present
                : watched.number.has_value() &&
                      holds_within(op, *watched.number, effect.conditions[rule].value, margin);
        if (holds) {
          matched = true;
          break;
        }
      }
      break;
    }
  }

  if (matched) {
    if (!state.holding) {
      state.holding = true;
      state.started_us = now_us;
    }
    state.hold_until_us = now_us + static_cast<std::uint64_t>(effect.hold_ms) * 1000;
    return true;
  }
  if (state.holding && now_us < state.hold_until_us) {
    return true;
  }
  state.holding = false;
  return false;
}

}
