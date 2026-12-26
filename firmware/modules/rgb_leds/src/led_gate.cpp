#include "led_gate.hpp"

#include <algorithm>

#include "value_conditions.hpp"

namespace pitrig::rgb_leds {
namespace {

[[nodiscard]] conditions::Watched watched_value(const telemetry::ITelemetryReader& reader,
                                                const telemetry::Handle field) {
  return field.valid() ? conditions::watch(reader.read(field)) : conditions::Watched{};
}

[[nodiscard]] bool names_field(const configuration::LedCondition& rule) {
  return !configuration::text_view(rule.binding).empty();
}

[[nodiscard]] bool stands_alone(const configuration::LedCondition& rule) {
  return names_field(rule) || rule.event != configuration::LedEvent::none;
}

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

[[nodiscard]] bool moved(const configuration::LedEvent event, const RuleState& state) {
  if (!state.known || !state.arrived) {
    return false;
  }
  switch (event) {
    case configuration::LedEvent::increased:
      return state.latest > state.seen;
    case configuration::LedEvent::decreased:
      return state.latest < state.seen;
    default:
      return state.latest != state.seen;
  }
}

[[nodiscard]] bool rule_matches(const configuration::LedCondition& rule,
                                const conditions::Watched& watched, const double margin,
                                RuleState& state) {
  state.latest = watched.number.value_or(0.0);
  state.arrived = watched.number.has_value();
  if (rule.event != configuration::LedEvent::none) {
    return moved(rule.event, state);
  }
  if (rule.op == configuration::ConditionOperator::unavailable) {
    return !watched.present;
  }
  return state.arrived && holds_within(rule.op, state.latest, rule.value, margin);
}

}

RuleFields fields_of(const telemetry::ITelemetryRegistry& registry,
                     const std::span<const configuration::LedCondition> conditions) {
  RuleFields fields{};
  for (std::size_t index = 0; index < conditions.size(); ++index) {
    fields[index] = registry.resolve(configuration::text_view(conditions[index].binding));
  }
  return fields;
}

bool rules_match(const GateRules& gate, const telemetry::ITelemetryReader& reader,
                 GateState& state) {
  const bool all = gate.match == configuration::LedConditionMatch::all;
  const bool one_field = std::ranges::none_of(gate.conditions, stands_alone);
  const conditions::Watched shared = watched_value(reader, gate.shared);
  bool matched = all;
  for (std::size_t index = 0; index < gate.conditions.size(); ++index) {
    const configuration::LedCondition& rule = gate.conditions[index];
    RuleState& watching = state.rules[index];
    const bool own_field = names_field(rule);
    const bool eased = state.holding && (one_field || watching.held);
    const float margin = own_field ? rule.hysteresis : gate.hysteresis;
    watching.matched =
        rule_matches(rule, own_field ? watched_value(reader, gate.fields[index]) : shared,
                     eased ? margin : 0.0F, watching);
    matched = all ? matched && watching.matched : matched || watching.matched;
  }
  return matched;
}

void settle_gate(GateState& state, const std::uint16_t hold_ms, const std::uint64_t now_us) {
  for (RuleState& rule : state.rules) {
    rule.seen = rule.latest;
    rule.known = rule.arrived;
    rule.held = rule.matched;
  }
  if (state.matched) {
    state.holding = true;
    state.hold_until_us = now_us + static_cast<std::uint64_t>(hold_ms) * 1000;
  } else if (now_us >= state.hold_until_us) {
    state.holding = false;
  }
}

}
