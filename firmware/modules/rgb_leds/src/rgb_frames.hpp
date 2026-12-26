#pragma once

#include <cstddef>
#include <cstdint>

#include "freertos/FreeRTOS.h"
#include "led_fade.hpp"
#include "led_gate.hpp"
#include "led_paint.hpp"
#include "telemetry_state.hpp"
#include "value_conditions.hpp"

namespace pitrig::rgb_leds {

struct EffectBinding {
  telemetry::Handle value{};
  telemetry::Handle condition{};
  const configuration::LedSpriteConfiguration* sprite{};
  const configuration::FieldLabelSet* labels{};
  const LayerGroup* group{};
  RuleFields rules{};
  Area area{};
};

struct EffectState {
  std::uint64_t started_us{};
  ColorRuleState colors{};
  GateState gate{};
  FadeState fade{};
  conditions::Watched watched{};
  telemetry::TelemetryRead value{};
};

inline constexpr char kLedTag[] = "rgb_leds";
inline constexpr std::uint32_t kFramePeriodMs = 16;
inline constexpr std::uint32_t kRefreshesPerFrame = 4;
inline constexpr std::size_t kRefreshedWireBytes = 300;
inline constexpr std::uint8_t kDitherTailFrames = 30;
inline constexpr std::uint8_t kResendFrames = 60;
inline constexpr std::uint32_t kTaskStackBytes = 6144;
inline constexpr UBaseType_t kTaskPriority = 3;

}
