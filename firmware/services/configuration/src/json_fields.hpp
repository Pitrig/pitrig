#pragma once

#include <array>
#include <cstddef>
#include <cstdint>
#include <string_view>

#include "json_readers.hpp"

namespace pitrig::configuration::json {

[[nodiscard]] bool parse_field(const cJSON* object, TelemetryFieldEntry& field,
                               std::string_view name, ValidationFailure& failure);

[[nodiscard]] bool parse_label_set(const cJSON* object, FieldLabelSet& set,
                                   std::string_view name, ValidationFailure& failure);

[[nodiscard]] bool parse_unit_set(const cJSON* object, UnitSet& set, ValidationFailure& failure);

template <std::size_t Capacity>
[[nodiscard]] bool parse_fields(const cJSON* const object,
                                std::array<TelemetryFieldEntry, Capacity>& fields,
                                std::uint8_t& count, const std::string_view name,
                                ValidationFailure& failure) {
  return read_array(object, "fields", fields, count, name, ValidationError::out_of_range, failure,
                    [name, &failure](const cJSON* const item, TelemetryFieldEntry& field) {
                      return parse_field(item, field, name, failure);
                    },
                    "fields");
}

template <std::size_t Capacity>
[[nodiscard]] bool parse_label_sets(const cJSON* const object,
                                    std::array<FieldLabelSet, Capacity>& sets,
                                    std::uint8_t& count, const std::string_view name,
                                    ValidationFailure& failure) {
  return read_array(object, "labels", sets, count, name, ValidationError::out_of_range, failure,
                    [name, &failure](const cJSON* const item, FieldLabelSet& set) {
                      return parse_label_set(item, set, name, failure);
                    },
                    "labels");
}

}
