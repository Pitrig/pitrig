#include <span>
#include <string_view>

#include "validation/hardware_rules.hpp"
#include "validation/value_rules.hpp"

namespace pitrig::configuration::validation {
namespace {

[[nodiscard]] bool validate_watched(const LedEffect& effect, ValidationFailure& failure) {
  const bool gated = effect.gate == LedGate::conditions;
  const bool coloured = effect.color_rule_count != 0;
  const bool watched = !text_view(effect.condition_source.binding).empty();
  if (watched != (gated || coloured) || (gated && effect.condition_count == 0)) {
    return reject(failure, ValidationError::invalid_module, "hardware.effects.condition_source");
  }
  if (gated &&
      !validate_led_conditions(std::span(effect.conditions).first(effect.condition_count),
                               effect.hold_ms, "hardware.effects.conditions", failure)) {
    return false;
  }
  for (std::uint8_t index = 0; index < effect.color_rule_count; ++index) {
    const LedColorRule& rule = effect.color_rules[index];
    if (const std::string_view out_of_range = schema::range_error(rule); !out_of_range.empty()) {
      return reject(failure, ValidationError::invalid_module, out_of_range);
    }
    if (rule.color == kTransparentColor && rule.background_color == kTransparentColor &&
        rule.blink_ms == 0) {
      return reject(failure, ValidationError::invalid_module, "hardware.effects.color_rules");
    }
  }
  return true;
}

[[nodiscard]] const LedSpriteConfiguration* named_sprite(const HardwareDeviceConfiguration& device,
                                                         const std::string_view id) {
  for (std::uint8_t index = 0; index < device.sprite_count; ++index) {
    if (text_view(device.sprites[index].id) == id) {
      return &device.sprites[index];
    }
  }
  return nullptr;
}

[[nodiscard]] bool validate_parts(const HardwareDeviceConfiguration& device,
                                  const LedEffect& effect, ValidationFailure& failure) {
  if (effect.part_count == 0) {
    return true;
  }
  if (device.type != HardwareDeviceType::rgb_strip) {
    return reject(failure, ValidationError::invalid_module, "hardware.effects.parts");
  }
  const std::size_t lamps = led_device_lamps(device);
  for (std::uint8_t index = 0; index < effect.part_count; ++index) {
    const LedPart& part = effect.parts[index];
    if (const std::string_view out_of_range = schema::range_error(part); !out_of_range.empty()) {
      return reject(failure, ValidationError::invalid_module, out_of_range);
    }
    if (static_cast<std::size_t>(part.from) + part.count > lamps) {
      return reject(failure, ValidationError::invalid_module, "hardware.effects.parts");
    }
  }
  return true;
}

[[nodiscard]] bool validate_panel_area(const HardwareDeviceConfiguration& device,
                                       const LedEffect& effect, ValidationFailure& failure) {
  const std::string_view mask = text_view(effect.panel_mask);
  if (mask.empty()) {
    return true;
  }
  if (device.type != HardwareDeviceType::rgb_matrix) {
    return reject(failure, ValidationError::invalid_module, "hardware.effects.panel_mask");
  }
  const std::size_t pixels = static_cast<std::size_t>(device.width) * device.height;
  if (mask.size() != (pixels + 3) / 4) {
    return reject(failure, ValidationError::invalid_module, "hardware.effects.panel_mask");
  }
  bool lit = false;
  for (const char digit : mask) {
    const int value = led_palette_digit(digit);
    if (value < 0) {
      return reject(failure, ValidationError::invalid_module, "hardware.effects.panel_mask");
    }
    lit = lit || value != 0;
  }
  return lit ? true
             : reject(failure, ValidationError::invalid_module, "hardware.effects.panel_mask");
}

[[nodiscard]] bool validate_content(const HardwareDeviceConfiguration& device,
                                    const LedEffect& effect, ValidationFailure& failure) {
  switch (effect.type) {
    case LedEffectType::gradient:
      return effect.stop_count >= 2
                 ? true
                 : reject(failure, ValidationError::invalid_module, "hardware.effects.stops");
    case LedEffectType::steps:
      return effect.step_count >= 1
                 ? true
                 : reject(failure, ValidationError::invalid_module, "hardware.effects.steps");
    case LedEffectType::gauge:
      return effect.stop_count != 1
                 ? true
                 : reject(failure, ValidationError::invalid_module, "hardware.effects.stops");
    case LedEffectType::sprite: {
      const LedSpriteConfiguration* const sprite = named_sprite(device, text_view(effect.sprite));
      if (sprite == nullptr) {
        return reject(failure, ValidationError::invalid_led_sprite, "hardware.effects.sprite");
      }
      return effect.sprite_frame < sprite->frame_count
                 ? true
                 : reject(failure, ValidationError::invalid_led_sprite,
                          "hardware.effects.sprite_frame");
    }
    case LedEffectType::text:
      return !text_view(effect.text).empty() || !text_view(effect.source.binding).empty()
                 ? true
                 : reject(failure, ValidationError::invalid_module, "hardware.effects.text");
    default:
      return true;
  }
}

[[nodiscard]] bool validate_effect(const HardwareDeviceConfiguration& device,
                                   const LedEffect& effect, ValidationFailure& failure) {
  if (const std::string_view out_of_range = schema::range_error(effect); !out_of_range.empty()) {
    return reject(failure, ValidationError::invalid_module, out_of_range);
  }
  if (effect.type == LedEffectType::text && device.type != HardwareDeviceType::rgb_matrix) {
    return reject(failure, ValidationError::invalid_module, "hardware.effects.type");
  }
  if (effect.hysteresis < 0.0F) {
    return reject(failure, ValidationError::invalid_module, "hardware.effects.hysteresis");
  }
  if (!validate_parts(device, effect, failure) || !validate_panel_area(device, effect, failure)) {
    return false;
  }
  if (effect.source.modifier_count != 0 || effect.condition_source.modifier_count != 0) {
    return reject(failure, ValidationError::invalid_module, "hardware.effects.source");
  }
  const bool bound = !text_view(effect.source.binding).empty();
  if (bound && !led_effect_reads_value(effect.type)) {
    return reject(failure, ValidationError::invalid_module, "hardware.effects.source");
  }
  if (!bound && (effect.type == LedEffectType::steps || effect.type == LedEffectType::gauge)) {
    return reject(failure, ValidationError::invalid_module, "hardware.effects.source");
  }
  return validate_watched(effect, failure) && validate_content(device, effect, failure);
}

}

bool validate_led_effects(const HardwareDeviceConfiguration& device, ValidationFailure& failure) {
  for (std::uint8_t index = 0; index < device.effect_count; ++index) {
    if (!validate_effect(device, device.effects[index], failure)) {
      return false;
    }
  }
  return true;
}

}
