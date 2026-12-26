#include <span>

#include "led_fade.hpp"
#include "led_gate.hpp"
#include "led_profile.hpp"
#include "rgb_frames.hpp"
#include "rgb_leds.hpp"

namespace pitrig::rgb_leds {
namespace {

void read_values(const telemetry::ITelemetryReader& reader, const EffectBinding& binding,
                 EffectState& state) {
  state.watched = binding.condition.valid() ? conditions::watch(reader.read(binding.condition))
                                            : conditions::Watched{};
  state.value = binding.value.valid() ? reader.read(binding.value) : telemetry::TelemetryRead{};
}

}

bool RgbLeds::gate_matches(const std::size_t output, const std::size_t index,
                           const std::uint64_t now_us) {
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
  const EffectBinding& binding = bindings_[slot];
  const GateRules rules{.conditions = std::span(effect.conditions).first(effect.condition_count),
                        .fields = binding.rules,
                        .match = effect.condition_match,
                        .shared = binding.condition,
                        .hysteresis = effect.hysteresis};
  return effect.condition_count != 0 && rules_match(rules, *reader_, states_[slot].gate);
}

bool RgbLeds::match_gates(const std::uint64_t now_us) {
  bool changed = false;
  const auto match = [&changed](GateState& gate, const bool matched) {
    changed = changed || gate.matched != matched;
    gate.matched = matched;
  };
  for (LayerGroup& group : std::span(groups_, group_count_)) {
    const configuration::LedGroup& settings = group.settings;
    const GateRules rules{
        .conditions = std::span(settings.conditions).first(settings.condition_count),
        .fields = group.fields,
        .match = settings.condition_match};
    match(group.gate, settings.condition_count == 0 || rules_match(rules, *reader_, group.gate));
  }
  for (std::size_t output = 0; output < output_count_; ++output) {
    for (std::size_t index = 0; index < devices_[output]->effect_count; ++index) {
      match(states_[output * kMaximumEffects + index].gate, gate_matches(output, index, now_us));
    }
  }
  return changed;
}

void RgbLeds::follow_profile() {
  const telemetry::TelemetryRead read =
      profile_field_.valid() ? reader_->read(profile_field_) : telemetry::TelemetryRead{};
  const bool told = read.available && read.handle.type == telemetry::ValueType::uint32;
  profile_->follow(told ? read.value.typed.uint32_value : 0U, profile_steps_.exchange(0U));
  for (LayerGroup& group : std::span(groups_, group_count_)) {
    group.shown = profile_->shows(group.settings);
  }
}

void RgbLeds::settle_gates(const std::uint64_t now_us) {
  std::int64_t arrival = reader_->last_arrival_us();
  (void)match_gates(now_us);
  while (reader_->last_arrival_us() != arrival) {
    arrival = reader_->last_arrival_us();
    if (!match_gates(now_us)) {
      break;
    }
  }
  follow_profile();
  for (LayerGroup& group : std::span(groups_, group_count_)) {
    settle_gate(group.gate, group.settings.hold_ms, now_us);
  }
  for (std::size_t output = 0; output < output_count_; ++output) {
    for (std::size_t index = 0; index < devices_[output]->effect_count; ++index) {
      const std::size_t slot = output * kMaximumEffects + index;
      light_layer(devices_[output]->effects[index], bindings_[slot], states_[slot], now_us);
    }
  }
}

void RgbLeds::light_layer(const configuration::LedEffect& effect, const EffectBinding& binding,
                          EffectState& state, const std::uint64_t now_us) const {
  settle_gate(state.gate, effect.hold_ms, now_us);
  const bool lit = state.gate.holding && (binding.group == nullptr || binding.group->lights());
  if (lit && !state.fade.lit) {
    state.started_us = now_us;
  }
  if (lit) {
    read_values(*reader_, binding, state);
  }
  turn(state.fade, lit, effect.fade_ms, now_us);
}

}
