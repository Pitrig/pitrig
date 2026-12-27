#include "rgb_frames.hpp"

#include <algorithm>
#include <array>
#include <span>

#include "esp_task_wdt.h"
#include "esp_timer.h"
#include "freertos/FreeRTOS.h"
#include "freertos/semphr.h"
#include "freertos/task.h"
#include "led_device.hpp"
#include "led_matrix_paint.hpp"
#include "led_paint.hpp"
#include "rgb_leds.hpp"
#include "value_conditions.hpp"

namespace pitrig::rgb_leds {
namespace {

void order_by_activation(const std::span<std::uint8_t> order, const EffectState* const states) {
  for (std::size_t slot = 1; slot < order.size(); ++slot) {
    const std::uint8_t index = order[slot];
    const std::uint64_t started = states[index].started_us;
    std::size_t place = slot;
    while (place > 0 && states[order[place - 1]].started_us > started) {
      order[place] = order[place - 1];
      --place;
    }
    order[place] = index;
  }
}

[[nodiscard]] bool sweeps_diagonally(const configuration::LedEffect& effect) {
  return effect.type == configuration::LedEffectType::animation &&
         effect.animation == configuration::LedAnimationKind::rainbow;
}

void paint_lamps(led::Output& output, const led::Matrix& matrix, const EffectBinding& binding,
                 const configuration::LedEffect& effect, const LayerColors& colors,
                 const std::optional<double> value, const std::uint64_t elapsed_us) {
  const auto draw = [&](const Surface& surface) {
    if (effect.type == configuration::LedEffectType::sprite) {
      paint_strip_sprite(surface, binding.sprite, effect, value, colors.tint, elapsed_us);
    } else {
      paint(surface, effect, colors.ink, value, elapsed_us);
    }
  };
  const Parts parts = parts_of(effect);
  if (parts.empty()) {
    draw(surface_of(output, matrix, binding.area, effect));
  } else if (effect.layout == configuration::LedPartLayout::each) {
    for (const configuration::LedPart& part : parts) {
      draw(Surface{output, Parts{&part, 1}, effect.inverted, effect.mirrored});
    }
  } else {
    draw(Surface{output, parts, effect.inverted, effect.mirrored});
  }
}

[[nodiscard]] led::Dither dither_of(const bool moving, const bool refreshed) {
  if (!moving) {
    return led::Dither::none;
  }
  return refreshed ? led::Dither::bright_lamps : led::Dither::bright_channels;
}

void pace(TickType_t& wake, const std::uint32_t period_ms) {
  if (xTaskDelayUntil(&wake, pdMS_TO_TICKS(period_ms)) == pdFALSE) {
    vTaskDelay(1);
    wake = xTaskGetTickCount();
  }
}

}

void RgbLeds::run() {
  prepare_wheel();
  for (;;) {
    (void)ulTaskNotifyTake(pdTRUE, portMAX_DELAY);
    if (running_.load()) {
      (void)esp_task_wdt_add(nullptr);
      paint_frames();
      settle_transmissions();
      if (extinguished_.load()) {
        darken_outputs();
      }
      (void)esp_task_wdt_delete(nullptr);
    }
    (void)xSemaphoreGive(static_cast<SemaphoreHandle_t>(parked_));
  }
}

void RgbLeds::paint_frames() {
  TickType_t wake = xTaskGetTickCount();
  while (running_.load() && !extinguished_.load()) {
    render(static_cast<std::uint64_t>(esp_timer_get_time()));
    const std::uint32_t passes = any_refreshing() ? kRefreshesPerFrame : 1;
    for (std::uint32_t pass = 1; pass < passes; ++pass) {
      (void)esp_task_wdt_reset();
      if (xTaskDelayUntil(&wake, pdMS_TO_TICKS(kFramePeriodMs / passes)) == pdTRUE &&
          running_.load()) {
        refresh();
      }
    }
    (void)esp_task_wdt_reset();
    pace(wake, kFramePeriodMs / passes);
  }
}

void RgbLeds::render(const std::uint64_t now_us) {
  settle_transmissions();
  settle_gates(now_us);
  for (std::size_t index = 0; index < output_count_; ++index) {
    if (paint_output(index, now_us)) {
      in_flight_[index] = true;
    }
  }
}

void RgbLeds::refresh() {
  for (std::size_t index = 0; index < output_count_; ++index) {
    if (!refreshing_[index] ||
        (in_flight_[index] && !outputs_[index].finish(led::kTransmitTimeoutMs))) {
      continue;
    }
    in_flight_[index] = outputs_[index].flush(trims_[index]);
  }
}

void RgbLeds::settle_transmissions() {
  for (std::size_t index = 0; index < output_count_; ++index) {
    if (in_flight_[index]) {
      in_flight_[index] = !outputs_[index].finish(led::kTransmitTimeoutMs);
    }
  }
}

void RgbLeds::darken_outputs() {
  for (std::size_t index = 0; index < output_count_; ++index) {
    outputs_[index].darken();
  }
}

bool RgbLeds::any_refreshing() const {
  return std::any_of(refreshing_.begin(), refreshing_.begin() + output_count_,
                     [](const bool refreshing) { return refreshing; });
}

bool RgbLeds::paint_output(const std::size_t output, const std::uint64_t now_us) {
  refreshing_[output] = false;
  if (in_flight_[output]) {
    return false;
  }
  const configuration::HardwareDeviceConfiguration& device = *devices_[output];
  const EffectState* const states = states_ + output * kMaximumEffects;
  outputs_[output].clear();
  std::array<std::uint8_t, kMaximumEffects> order{};
  std::uint8_t painting = 0;
  for (std::uint8_t index = 0; index < device.effect_count; ++index) {
    if (level_of(states[index].fade, device.effects[index].fade_ms, now_us) != 0) {
      order[painting++] = index;
    }
  }
  order_by_activation({order.data(), painting}, states);
  for (std::uint8_t slot = 0; slot < painting; ++slot) {
    paint_layer(output, order[slot], now_us);
  }
  return flush_output(output);
}

void RgbLeds::paint_layer(const std::size_t output, const std::uint8_t index,
                          const std::uint64_t now_us) {
  const FadeState& fade = states_[output * kMaximumEffects + index].fade;
  const std::uint8_t level = level_of(fade, devices_[output]->effects[index].fade_ms, now_us);
  if (level == kFullLevel) {
    paint_effect(output, index, now_us);
    return;
  }
  const std::span beneath{beneath_, led::working_bytes(outputs_[output].lamps())};
  outputs_[output].copy_to(beneath);
  paint_effect(output, index, now_us);
  outputs_[output].blend_over(beneath, level);
}

void RgbLeds::paint_effect(const std::size_t output, const std::uint8_t index,
                           const std::uint64_t now_us) {
  const configuration::HardwareDeviceConfiguration& device = *devices_[output];
  const EffectBinding& binding = bindings_[output * kMaximumEffects + index];
  const configuration::LedEffect& effect = device.effects[index];
  EffectState& state = states_[output * kMaximumEffects + index];
  const LayerColors colors = colors_of(effect, state.watched, state.colors, now_us);
  if (binding.area.width == 0) {
    return;
  }
  if (colors.background.has_value()) {
    if (effect.background_everywhere) {
      fill_output(outputs_[output], *colors.background);
    } else if (effect.part_count == 0) {
      fill_area(outputs_[output], geometry_[output], binding.area, *colors.background);
    } else {
      fill_parts(outputs_[output], parts_of(effect), *colors.background);
    }
  }
  const std::uint16_t blink_ms = colors.blink_ms != 0 ? colors.blink_ms : effect.blink_ms;
  const std::uint64_t blink_since = colors.blink_ms != 0 ? colors.since_us : state.started_us;
  if (blink_ms != 0) {
    const std::uint64_t period = static_cast<std::uint64_t>(blink_ms) * 1000;
    if (((now_us - blink_since) / (period / 2)) % 2 == 1) {
      return;
    }
  }
  std::optional<double> value;
  if (binding.value.valid()) {
    value = conditions::condition_value(state.value);
  }
  const std::uint64_t elapsed_us = now_us - state.started_us;
  if (device.type == configuration::HardwareDeviceType::rgb_matrix &&
      (configuration::led_effect_draws_pixels(effect.type) || sweeps_diagonally(effect))) {
    const Panel panel = panel_of(outputs_[output], geometry_[output], binding.area);
    if (sweeps_diagonally(effect)) {
      paint_rainbow(panel, effect, elapsed_us);
    } else if (effect.type == configuration::LedEffectType::sprite) {
      paint_sprite(panel, binding.sprite, effect, value, colors.tint, elapsed_us);
    } else {
      std::array<char, configuration::kLedTextCapacity + telemetry::kTelemetryTextCapacity>
          scratch{};
      paint_text(panel, effect, effect_text(effect, binding.labels, state.value, scratch),
                 colors.ink, elapsed_us);
    }
    return;
  }
  paint_lamps(outputs_[output], geometry_[output], binding, effect, colors, value, elapsed_us);
}

bool RgbLeds::flush_output(const std::size_t output) {
  const configuration::HardwareDeviceConfiguration& device = *devices_[output];
  const std::uint8_t brightness = output_brightness(device.brightness);
  if (outputs_[output].changed() || brightness != flushed_brightness_[output]) {
    quiet_frames_[output] = 0;
  } else if (quiet_frames_[output] > kDitherTailFrames) {
    if (++quiet_frames_[output] <= kDitherTailFrames + kResendFrames) {
      return false;
    }
    quiet_frames_[output] = kDitherTailFrames;
  }
  flushed_brightness_[output] = brightness;
  const bool moving = quiet_frames_[output] < kDitherTailFrames;
  const bool refreshed =
      outputs_[output].dma() && outputs_[output].wire_size() <= kRefreshedWireBytes;
  const led::Trim trim{.brightness = brightness,
                       .gamma = device.gamma,
                       .current_limit_ma = device.current_limit_ma,
                       .dither = dither_of(moving, refreshed),
                       .order = color_order_of(device.color_order)};
  if (!outputs_[output].flush(trim)) {
    return false;
  }
  outputs_[output].settle();
  ++quiet_frames_[output];
  trims_[output] = trim;
  refreshing_[output] = moving && refreshed;
  return true;
}

std::uint8_t RgbLeds::output_brightness(const std::uint8_t configured) const {
  if (!lit_.load()) {
    return 0;
  }
  return static_cast<std::uint8_t>(static_cast<std::uint32_t>(configured) * scale_percent_.load() /
                                   100U);
}

}
