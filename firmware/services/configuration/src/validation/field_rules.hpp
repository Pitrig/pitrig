#pragma once

#include <span>
#include <string_view>

#include "application_configuration.hpp"
#include "configuration_schema_generated.hpp"
#include "telemetry_registry.hpp"

namespace pitrig::configuration::validation {

class FieldTable {
 public:
  explicit FieldTable(const std::span<const TelemetryFieldEntry> fields) : fields_(fields) {}

  [[nodiscard]] telemetry::Handle resolve(std::string_view wire) const;

 private:
  std::span<const TelemetryFieldEntry> fields_;
};

[[nodiscard]] std::span<const TelemetryFieldEntry> dashboard_fields(
    const DashboardConfiguration& dashboard);

[[nodiscard]] std::span<const TelemetryFieldEntry> module_fields(
    const ApplicationConfiguration& configuration);

[[nodiscard]] bool validate_fields(const ApplicationConfiguration& configuration,
                                   ValidationFailure& failure);

[[nodiscard]] bool validate_module_bindings(const ApplicationConfiguration& configuration,
                                            ValidationFailure& failure);

}
