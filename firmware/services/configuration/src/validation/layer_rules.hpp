#pragma once

#include <cstddef>

#include "application_configuration.hpp"
#include "validation/widget_validator.hpp"

namespace pitrig::configuration::validation {

[[nodiscard]] bool validate_shared_layers(const DashboardConfiguration& dashboard,
                                          const DisplayValidationProfile& display,
                                          Validator& validator, std::size_t& referenced_widgets,
                                          std::size_t& action_count, ValidationFailure& failure);

}
