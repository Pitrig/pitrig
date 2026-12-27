#include <cstdint>
#include <string_view>

#include "configuration_schema_generated.hpp"
#include "json_hardware.hpp"
#include "json_value_pipeline.hpp"

namespace pitrig::configuration::json {
namespace {

constexpr std::string_view kName = "hardware.effects";

[[nodiscard]] bool parse_parts(const cJSON* const object, LedEffect& config,
                               ValidationFailure& failure) {
  return read_array(
             object, "parts", config.parts, config.part_count, kName,
             ValidationError::invalid_module, failure,
             [&](const cJSON* const part, LedPart& parsed) {
               return valid_object(part, schema::kLedPartKeys, kName, failure) &&
                      read_integer(part, "from", parsed.from, kName, failure) &&
                      read_integer(part, "count", parsed.count, kName, failure) &&
                      read_boolean(part, "reversed", parsed.reversed, kName, failure);
             },
             "parts") &&
         read_enum(object, "layout", config.layout, led_part_layout_from_name, kName, failure);
}

[[nodiscard]] bool parse_gate(const cJSON* const object, LedEffect& config,
                              ValidationFailure& failure) {
  return read_enum(object, "gate", config.gate, led_gate_from_name, kName, failure) &&
         read_float(object, "hysteresis", config.hysteresis, kName, failure) &&
         parse_value_source(object, "condition_source", config.condition_source, kName, failure) &&
         read_array(
             object, "conditions", config.conditions, config.condition_count, kName,
             ValidationError::invalid_module, failure,
             [&](const cJSON* const rule, LedCondition& parsed) {
               return read_led_condition(rule, parsed, kName, failure);
             },
             "conditions") &&
         read_enum(object, "condition_match", config.condition_match, led_condition_match_from_name,
                   kName, failure) &&
         read_text(object, "group", config.group, kName, failure);
}

[[nodiscard]] bool parse_colors(const cJSON* const object, LedEffect& config,
                                ValidationFailure& failure) {
  return read_color(object, "background_color", config.background_color, kName, failure) &&
         read_boolean(object, "background_everywhere", config.background_everywhere, kName, failure) &&
         read_array(
             object, "color_rules", config.color_rules, config.color_rule_count, kName,
             ValidationError::invalid_module, failure,
             [&](const cJSON* const rule, LedColorRule& parsed) {
               return valid_object(rule, schema::kLedColorRuleKeys, kName, failure) &&
                      read_enum(rule, "op", parsed.op, condition_operator_from_name, kName,
                                failure) &&
                      read_float(rule, "value", parsed.value, kName, failure) &&
                      read_color(rule, "color", parsed.color, kName, failure) &&
                      read_color(rule, "background_color", parsed.background_color, kName,
                                 failure) &&
                      read_integer(rule, "blink_ms", parsed.blink_ms, kName, failure) &&
                      read_integer(rule, "hold_ms", parsed.hold_ms, kName, failure);
             },
             "color_rules");
}

[[nodiscard]] bool parse_painting(const cJSON* const object, LedEffect& config,
                                  ValidationFailure& failure) {
  return read_color(object, "color", config.color, kName, failure) &&
         parse_colors(object, config, failure) &&
         read_array(
             object, "stops", config.stops, config.stop_count, kName,
             ValidationError::invalid_module, failure,
             [&](const cJSON* const stop, ColorStop& parsed) {
               return read_color_stop(stop, parsed, kName, failure);
             },
             "stops") &&
         read_array(
             object, "steps", config.steps, config.step_count, kName,
             ValidationError::invalid_module, failure,
             [&](const cJSON* const step, IndicatorSegment& parsed) {
               return read_indicator_segment(step, parsed, kName, failure);
             },
             "steps");
}

[[nodiscard]] bool parse_content(const cJSON* const object, LedEffect& config,
                                 ValidationFailure& failure) {
  return read_enum(object, "animation", config.animation, led_animation_kind_from_name, kName,
                   failure) &&
         read_integer(object, "speed_ms", config.speed_ms, kName, failure) &&
         read_integer(object, "span", config.span, kName, failure) &&
         read_text(object, "sprite", config.sprite, kName, failure) &&
         read_integer(object, "sprite_frame", config.sprite_frame, kName, failure) &&
         read_boolean(object, "sprite_scaled", config.sprite_scaled, kName, failure) &&
         read_boolean(object, "sprite_loop", config.sprite_loop, kName, failure) &&
         read_boolean(object, "sprite_blend", config.sprite_blend, kName, failure) &&
         read_text(object, "text", config.text, kName, failure) &&
         read_enum(object, "font", config.font, led_font_from_name, kName, failure) &&
         read_enum(object, "lettering", config.lettering, led_lettering_from_name, kName, failure);
}

}

bool parse_led_effect(const cJSON* const object, LedEffect& config, ValidationFailure& failure) {
  if (!valid_object(object, schema::kLedEffectKeys, kName, failure) ||
      !read_enum(object, "type", config.type, led_effect_type_from_name, kName, failure) ||
      !read_text(object, "id", config.id, kName, failure) || !parse_parts(object, config, failure) ||
      !read_text(object, "panel_mask", config.panel_mask, kName, failure) ||
      !parse_value_source(object, "source", config.source, kName, failure) ||
      !read_float(object, "minimum", config.range.minimum, kName, failure) ||
      !read_float(object, "maximum", config.range.maximum, kName, failure) ||
      !parse_gate(object, config, failure) ||
      !read_integer(object, "hold_ms", config.hold_ms, kName, failure) ||
      !read_integer(object, "fade_ms", config.fade_ms, kName, failure) ||
      !read_integer(object, "blink_ms", config.blink_ms, kName, failure) ||
      !read_boolean(object, "mirrored", config.mirrored, kName, failure) ||
      !read_boolean(object, "inverted", config.inverted, kName, failure) ||
      !read_boolean(object, "partial_lamp", config.partial_lamp, kName, failure)) {
    return false;
  }
  return parse_painting(object, config, failure) && parse_content(object, config, failure);
}

}
