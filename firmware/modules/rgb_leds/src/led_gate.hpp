#pragma once

#include <array>
#include <cstddef>
#include <cstdint>
#include <span>

#include "application_configuration.hpp"
#include "telemetry_registry.hpp"
#include "telemetry_state.hpp"

namespace pitrig::rgb_leds {

using RuleFields = std::array<telemetry::Handle, configuration::kMaximumWidgetConditions>;

struct RuleState {
  double seen{};
  double latest{};
  bool known{};
  bool arrived{};
  bool held{};
  bool matched{};
};

struct GateState {
  std::uint64_t hold_until_us{};
  std::array<RuleState, configuration::kMaximumWidgetConditions> rules{};
  bool matched{};
  bool holding{};
};

struct GateRules {
  std::span<const configuration::LedCondition> conditions{};
  std::span<const telemetry::Handle> fields{};
  configuration::LedConditionMatch match{};
  telemetry::Handle shared{};
  float hysteresis{};
};

struct LayerGroup {
  configuration::LedGroup settings{};
  RuleFields fields{};
  GateState gate{};
  bool shown{true};

  [[nodiscard]] bool lights() const { return settings.enabled && shown && gate.holding; }
};

[[nodiscard]] RuleFields fields_of(const telemetry::ITelemetryRegistry& registry,
                                   std::span<const configuration::LedCondition> conditions);

[[nodiscard]] bool rules_match(const GateRules& gate, const telemetry::ITelemetryReader& reader,
                               GateState& state);

void settle_gate(GateState& state, std::uint16_t hold_ms, std::uint64_t now_us);

}
