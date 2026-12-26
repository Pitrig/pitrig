#pragma once

#include <string_view>

#include "application_configuration.hpp"
#include "cJSON.h"
#include "json_readers.hpp"

namespace pitrig::configuration::json {

[[nodiscard]] bool read_led_condition(const cJSON* rule, LedCondition& parsed,
                                      std::string_view name, ValidationFailure& failure);

[[nodiscard]] bool parse_led_effect(const cJSON* object, LedEffect& config,
                                    ValidationFailure& failure);

[[nodiscard]] bool parse_hardware(const cJSON* array, ApplicationConfiguration& configuration,
                                  ValidationFailure& failure);

[[nodiscard]] bool parse_led_groups(const cJSON* root, ApplicationConfiguration& configuration,
                                    ValidationFailure& failure);

[[nodiscard]] bool parse_led_profiles(const cJSON* object, LedProfilesConfiguration& profiles,
                                      ValidationFailure& failure);

}
