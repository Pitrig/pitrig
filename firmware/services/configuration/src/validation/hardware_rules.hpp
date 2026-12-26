#pragma once

#include <cstddef>
#include <cstdint>
#include <span>
#include <string_view>

#include "application_configuration.hpp"
#include "configuration_schema_generated.hpp"

namespace pitrig::configuration::validation {

[[nodiscard]] bool validate_led_effects(const HardwareDeviceConfiguration& device,
                                        ValidationFailure& failure);

[[nodiscard]] bool validate_led_conditions(std::span<const LedCondition> conditions,
                                           std::uint16_t hold_ms, std::string_view name,
                                           ValidationFailure& failure);

[[nodiscard]] bool validate_led_groups(const ApplicationConfiguration& configuration,
                                       ValidationFailure& failure);

[[nodiscard]] bool validate_led_profiles(const ApplicationConfiguration& configuration,
                                         ValidationFailure& failure);

[[nodiscard]] bool validate_hardware(const ApplicationConfiguration& configuration,
                                     const ValidationContext& profile, ValidationFailure& failure);

}
