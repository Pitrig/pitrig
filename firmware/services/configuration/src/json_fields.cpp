#include "json_fields.hpp"

namespace pitrig::configuration::json {

bool parse_field(const cJSON* const object, TelemetryFieldEntry& field,
                 const std::string_view name, ValidationFailure& failure) {
  return valid_object(object, schema::kTelemetryFieldEntryKeys, name, failure) &&
         read_text(object, "wire", field.wire, name, failure) &&
         read_enum(object, "type", field.type, telemetry_field_type_from_name, name, failure) &&
         read_enum(object, "derived", field.derived, derived_field_rule_from_name, name,
                   failure) &&
         read_integer(object, "argument", field.argument, name, failure) &&
         read_text(object, "source", field.source, name, failure);
}

bool parse_label_set(const cJSON* const object, FieldLabelSet& set, const std::string_view name,
                     ValidationFailure& failure) {
  return valid_object(object, schema::kFieldLabelSetKeys, name, failure) &&
         read_text(object, "field", set.field, name, failure) &&
         read_array(object, "labels", set.labels, set.label_count, name,
                    ValidationError::out_of_range, failure,
                    [name, &failure](const cJSON* const item, FieldLabel& label) {
                      return valid_object(item, schema::kFieldLabelKeys, name, failure) &&
                             read_integer(item, "code", label.code, name, failure) &&
                             read_text(item, "text", label.text, name, failure);
                    },
                    "labels");
}

bool parse_unit_set(const cJSON* const object, UnitSet& set, ValidationFailure& failure) {
  constexpr std::string_view kName = "dashboard.units";
  return valid_object(object, schema::kUnitSetKeys, kName, failure) &&
         read_text(object, "field", set.field, kName, failure) &&
         read_array(object, "choices", set.choices, set.choice_count, kName,
                    ValidationError::out_of_range, failure,
                    [kName, &failure](const cJSON* const item, UnitChoice& choice) {
                      return valid_object(item, schema::kUnitChoiceKeys, kName, failure) &&
                             read_float(item, "scale", choice.scale, kName, failure) &&
                             read_float(item, "offset", choice.offset, kName, failure);
                    },
                    "choices");
}

}
