#include <algorithm>
#include <cstddef>
#include <span>
#include <string_view>

#include "validation/hardware_rules.hpp"
#include "validation/value_rules.hpp"

namespace pitrig::configuration::validation {
namespace {

constexpr std::string_view kGroupConditions = "led_groups.conditions";

[[nodiscard]] bool names_group(const ApplicationConfiguration& configuration,
                               const std::size_t upto, const std::string_view id) {
  for (std::size_t index = 0; index < upto; ++index) {
    if (text_view(configuration.led_groups[index].id) == id) {
      return true;
    }
  }
  return false;
}

[[nodiscard]] bool validate_group(const ApplicationConfiguration& configuration,
                                  const std::size_t index, ValidationFailure& failure) {
  const LedGroup& group = configuration.led_groups[index];
  if (const std::string_view out_of_range = schema::range_error(group); !out_of_range.empty()) {
    return reject(failure, ValidationError::invalid_module, out_of_range);
  }
  const std::string_view id = text_view(group.id);
  if (id.empty() || names_group(configuration, index, id)) {
    return reject(failure, ValidationError::invalid_module, "led_groups.id");
  }
  const std::span rules = std::span(group.conditions).first(group.condition_count);
  for (const LedCondition& rule : rules) {
    if (value_binding_view(rule.binding).empty()) {
      return reject(failure, ValidationError::invalid_module, kGroupConditions);
    }
  }
  return validate_led_conditions(rules, group.hold_ms, kGroupConditions, failure);
}

}

bool validate_led_conditions(const std::span<const LedCondition> conditions,
                             const std::uint16_t hold_ms, const std::string_view name,
                             ValidationFailure& failure) {
  for (const LedCondition& rule : conditions) {
    const bool own_field = !value_binding_view(rule.binding).empty();
    if (rule.hysteresis < 0.0F || (!own_field && rule.hysteresis != 0.0F)) {
      return reject(failure, ValidationError::invalid_module, name, "hysteresis");
    }
    if (rule.event != LedEvent::none && hold_ms == 0) {
      return reject(failure, ValidationError::invalid_module, name, "event");
    }
  }
  return true;
}

bool validate_led_groups(const ApplicationConfiguration& configuration,
                         ValidationFailure& failure) {
  const std::size_t groups = configuration.led_group_count;
  if (groups > configuration.led_groups.size()) {
    return reject(failure, ValidationError::invalid_module, "led_groups");
  }
  for (std::size_t index = 0; index < groups; ++index) {
    if (!validate_group(configuration, index, failure)) {
      return false;
    }
  }
  for (std::size_t device = 0; device < configuration.device_count; ++device) {
    const HardwareDeviceConfiguration& hardware = configuration.hardware[device];
    for (std::size_t index = 0; index < hardware.effect_count; ++index) {
      const std::string_view named = text_view(hardware.effects[index].group);
      if (!named.empty() && !names_group(configuration, groups, named)) {
        return reject(failure, ValidationError::invalid_module, "hardware.effects.group");
      }
    }
  }
  return true;
}

bool validate_led_profiles(const ApplicationConfiguration& configuration,
                           ValidationFailure& failure) {
  constexpr std::string_view kProfiles = "led_profiles";
  const LedProfilesConfiguration& profiles = configuration.led_profiles;
  const std::size_t count = profiles.profile_count;
  if (count > profiles.profiles.size()) {
    return reject(failure, ValidationError::invalid_module, kProfiles, "profiles");
  }
  if (!schema::range_error(profiles).empty() ||
      profiles.fallback > std::max<std::size_t>(count, 1U)) {
    return reject(failure, ValidationError::invalid_module, kProfiles, "fallback");
  }
  for (const LedProfile& profile : std::span(profiles.profiles).first(count)) {
    if (text_view(profile.name).empty()) {
      return reject(failure, ValidationError::invalid_module, kProfiles, "name");
    }
  }
  for (std::size_t index = 0; index < configuration.led_group_count; ++index) {
    if (configuration.led_groups[index].hidden_profiles >> count != 0) {
      return reject(failure, ValidationError::invalid_module, "led_groups", "hidden_profiles");
    }
  }
  return true;
}

}
