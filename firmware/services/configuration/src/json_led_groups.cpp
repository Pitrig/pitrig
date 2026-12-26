#include <string_view>

#include "configuration_schema_generated.hpp"
#include "json_hardware.hpp"

namespace pitrig::configuration::json {
namespace {

constexpr std::string_view kName = "led_groups";

[[nodiscard]] bool parse_group(const cJSON* const object, LedGroup& group,
                               ValidationFailure& failure) {
  return valid_object(object, schema::kLedGroupKeys, kName, failure) &&
         read_text(object, "id", group.id, kName, failure) &&
         read_boolean(object, "enabled", group.enabled, kName, failure) &&
         read_enum(object, "condition_match", group.condition_match, led_condition_match_from_name,
                   kName, failure) &&
         read_array(
             object, "conditions", group.conditions, group.condition_count, kName,
             ValidationError::invalid_module, failure,
             [&](const cJSON* const rule, LedCondition& parsed) {
               return read_led_condition(rule, parsed, kName, failure);
             },
             "conditions") &&
         read_integer(object, "hold_ms", group.hold_ms, kName, failure) &&
         read_integer(object, "hidden_profiles", group.hidden_profiles, kName, failure);
}

}

bool read_led_condition(const cJSON* const rule, LedCondition& parsed, const std::string_view name,
                        ValidationFailure& failure) {
  return valid_object(rule, schema::kLedConditionKeys, name, failure) &&
         read_text(rule, "binding", parsed.binding, name, failure) &&
         read_float(rule, "hysteresis", parsed.hysteresis, name, failure) &&
         read_enum(rule, "event", parsed.event, led_event_from_name, name, failure) &&
         read_enum(rule, "op", parsed.op, condition_operator_from_name, name, failure) &&
         read_float(rule, "value", parsed.value, name, failure);
}

bool parse_led_groups(const cJSON* const root, ApplicationConfiguration& configuration,
                      ValidationFailure& failure) {
  return read_array(root, "led_groups", configuration.led_groups, configuration.led_group_count,
                    kName, ValidationError::invalid_module, failure,
                    [&](const cJSON* const object, LedGroup& group) {
                      return parse_group(object, group, failure);
                    });
}

bool parse_led_profiles(const cJSON* const object, LedProfilesConfiguration& profiles,
                        ValidationFailure& failure) {
  constexpr std::string_view kProfiles = "led_profiles";
  return valid_object(object, schema::kLedProfilesConfigurationKeys, kProfiles, failure) &&
         read_integer(object, "fallback", profiles.fallback, kProfiles, failure) &&
         read_array(
             object, "profiles", profiles.profiles, profiles.profile_count, kProfiles,
             ValidationError::invalid_module, failure,
             [&](const cJSON* const item, LedProfile& profile) {
               return valid_object(item, schema::kLedProfileKeys, kProfiles, failure) &&
                      read_text(item, "name", profile.name, kProfiles, failure);
             },
             "profiles");
}

}
