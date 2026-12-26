#include "validation/field_rules.hpp"

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>

#include "validation/value_rules.hpp"

namespace pitrig::configuration::validation {
namespace {

constexpr std::uint8_t kMaximumDerivedBit = 32;
constexpr std::uint8_t kMaximumDerivedColumn = 15;

[[nodiscard]] std::uint16_t key_of(const std::array<char, kValueBindingCapacity>& wire) {
  return telemetry::wire_key(text_view(wire));
}

[[nodiscard]] const TelemetryFieldEntry* source_of(const std::span<const TelemetryFieldEntry> table,
                                                   const TelemetryFieldEntry& field) {
  const std::uint16_t key = key_of(field.source);
  if (key == 0 || telemetry::system_field_index(key) < telemetry::kSystemFieldCount) {
    return nullptr;
  }
  const auto found = std::find_if(table.begin(), table.end(), [key](const auto& candidate) {
    return key_of(candidate.wire) == key && candidate.derived == DerivedFieldRule::none;
  });
  return found != table.end() ? &*found : nullptr;
}

[[nodiscard]] bool valid_entry(const std::span<const TelemetryFieldEntry> table,
                               const TelemetryFieldEntry& field) {
  const std::uint16_t key = key_of(field.wire);
  if (key == 0 || !terminated(field.wire) || !terminated(field.source)) {
    return false;
  }
  const bool plain = field.argument == 0 && text_view(field.source).empty();
  const telemetry::ValueType type = telemetry::field_value_type(field.type);
  if (const std::size_t system = telemetry::system_field_index(key);
      system < telemetry::kSystemFieldCount) {
    return plain && field.derived == DerivedFieldRule::none &&
           type == telemetry::system_fields::kFields[system].type;
  }
  const TelemetryFieldEntry* const source = source_of(table, field);
  switch (field.derived) {
    case DerivedFieldRule::none:
      return plain;
    case DerivedFieldRule::bit:
      return type == telemetry::ValueType::boolean && field.argument >= 1 &&
             field.argument <= kMaximumDerivedBit && source != nullptr &&
             source->type == TelemetryFieldType::uint32;
    case DerivedFieldRule::column:
      return (type == telemetry::ValueType::text || type == telemetry::ValueType::uint32 ||
              type == telemetry::ValueType::int32) &&
             field.argument <= kMaximumDerivedColumn && source != nullptr &&
             source->type == TelemetryFieldType::text;
  }
  return false;
}

[[nodiscard]] bool valid_table(const std::span<const TelemetryFieldEntry> table) {
  for (std::size_t index = 0; index < table.size(); ++index) {
    if (!valid_entry(table, table[index])) {
      return false;
    }
    const std::uint16_t key = key_of(table[index].wire);
    for (std::size_t earlier = 0; earlier < index; ++earlier) {
      if (key_of(table[earlier].wire) == key) {
        return false;
      }
    }
  }
  return true;
}

[[nodiscard]] bool resolves(const FieldTable& table,
                            const std::array<char, kValueBindingCapacity>& binding) {
  return value_binding_view(binding).empty() || table.resolve(value_binding_view(binding)).valid();
}

[[nodiscard]] bool all_resolve(const FieldTable& table,
                               const std::span<const LedCondition> conditions) {
  return std::all_of(conditions.begin(), conditions.end(), [&table](const LedCondition& rule) {
    return resolves(table, rule.binding);
  });
}

[[nodiscard]] bool coded(const FieldTable& table,
                         const std::array<char, kValueBindingCapacity>& field) {
  const telemetry::Handle handle = table.resolve(value_binding_view(field));
  return handle.valid() && (handle.type == telemetry::ValueType::int32 ||
                            handle.type == telemetry::ValueType::uint32 ||
                            handle.type == telemetry::ValueType::boolean);
}

template <typename Set, std::size_t Capacity>
[[nodiscard]] bool unique_fields(const std::array<Set, Capacity>& sets, const std::size_t count) {
  for (std::size_t index = 0; index < count; ++index) {
    for (std::size_t earlier = 0; earlier < index; ++earlier) {
      if (text_view(sets[earlier].field) == text_view(sets[index].field)) {
        return false;
      }
    }
  }
  return true;
}

template <std::size_t Capacity>
[[nodiscard]] bool valid_labels(const std::array<FieldLabelSet, Capacity>& sets,
                                const std::uint8_t count, const FieldTable& table) {
  if (count > sets.size() || !unique_fields(sets, count)) {
    return false;
  }
  for (std::size_t index = 0; index < count; ++index) {
    const FieldLabelSet& set = sets[index];
    if (!terminated(set.field) || !coded(table, set.field) || set.label_count == 0 ||
        set.label_count > set.labels.size()) {
      return false;
    }
    for (std::size_t label = 0; label < set.label_count; ++label) {
      const FieldLabel& entry = set.labels[label];
      if (!terminated(entry.text) || text_view(entry.text).empty()) {
        return false;
      }
      for (std::size_t earlier = 0; earlier < label; ++earlier) {
        if (set.labels[earlier].code == entry.code) {
          return false;
        }
      }
    }
  }
  return true;
}

[[nodiscard]] bool valid_units(const DashboardConfiguration& dashboard, const FieldTable& table) {
  if (dashboard.unit_set_count > dashboard.unit_sets.size() ||
      !unique_fields(dashboard.unit_sets, dashboard.unit_set_count)) {
    return false;
  }
  for (std::size_t index = 0; index < dashboard.unit_set_count; ++index) {
    const UnitSet& set = dashboard.unit_sets[index];
    if (!terminated(set.field) || !coded(table, set.field) || set.choice_count == 0 ||
        set.choice_count > set.choices.size()) {
      return false;
    }
    for (std::size_t choice = 0; choice < set.choice_count; ++choice) {
      if (!std::isfinite(set.choices[choice].scale) ||
          !std::isfinite(set.choices[choice].offset)) {
        return false;
      }
    }
  }
  for (std::size_t widget = 0;
       widget < dashboard.text_widget_count && widget < dashboard.text_widgets.size(); ++widget) {
    const TextWidgetConfiguration& text = dashboard.text_widgets[widget];
    for (std::size_t source = 0; source < text.source_count && source < text.sources.size();
         ++source) {
      const ValueTransform& transform = text.sources[source].transform;
      const std::string_view unit = value_binding_view(transform.unit);
      if (!terminated(transform.unit) ||
          (!unit.empty() &&
           (transform.type != ValueTransformType::number ||
            set_for_field(dashboard.unit_sets, dashboard.unit_set_count, unit) == nullptr))) {
        return false;
      }
    }
  }
  return true;
}

}

telemetry::Handle FieldTable::resolve(const std::string_view wire) const {
  const std::uint16_t key = telemetry::wire_key(wire);
  if (key == 0) {
    return {};
  }
  if (const std::size_t system = telemetry::system_field_index(key);
      system < telemetry::kSystemFieldCount) {
    return telemetry::system_field_handle(system);
  }
  for (std::size_t index = 0; index < fields_.size(); ++index) {
    if (key_of(fields_[index].wire) == key) {
      return {
          .index = static_cast<std::uint16_t>(telemetry::kSystemFieldCount + index),
          .type = telemetry::field_value_type(fields_[index].type),
      };
    }
  }
  return {};
}

std::span<const TelemetryFieldEntry> dashboard_fields(const DashboardConfiguration& dashboard) {
  return std::span(dashboard.fields)
      .first(std::min<std::size_t>(dashboard.field_count, dashboard.fields.size()));
}

std::span<const TelemetryFieldEntry> module_fields(const ApplicationConfiguration& configuration) {
  return std::span(configuration.module_fields)
      .first(std::min<std::size_t>(configuration.module_field_count,
                                   configuration.module_fields.size()));
}

bool validate_fields(const ApplicationConfiguration& configuration, ValidationFailure& failure) {
  const std::span<const TelemetryFieldEntry> dashboard = dashboard_fields(configuration.dashboard);
  const std::span<const TelemetryFieldEntry> modules = module_fields(configuration);
  if (configuration.dashboard.field_count > configuration.dashboard.fields.size() ||
      !valid_table(dashboard)) {
    return reject(failure, ValidationError::invalid_dashboard, "dashboard.fields");
  }
  if (configuration.module_field_count > configuration.module_fields.size() ||
      !valid_table(modules)) {
    return reject(failure, ValidationError::invalid_module, "fields");
  }
  for (const TelemetryFieldEntry& field : modules) {
    const std::uint16_t key = key_of(field.wire);
    for (const TelemetryFieldEntry& other : dashboard) {
      if (key_of(other.wire) == key && !same_telemetry_field(field, other)) {
        return reject(failure, ValidationError::invalid_dashboard, "dashboard.fields");
      }
    }
  }
  const FieldTable dashboard_table(dashboard);
  if (!valid_labels(configuration.dashboard.label_sets, configuration.dashboard.label_set_count,
                    dashboard_table)) {
    return reject(failure, ValidationError::invalid_dashboard, "dashboard.labels");
  }
  if (!valid_units(configuration.dashboard, dashboard_table)) {
    return reject(failure, ValidationError::invalid_dashboard, "dashboard.units");
  }
  if (!valid_labels(configuration.module_label_sets, configuration.module_label_set_count,
                    FieldTable(modules))) {
    return reject(failure, ValidationError::invalid_module, "labels");
  }
  return true;
}

bool validate_module_bindings(const ApplicationConfiguration& configuration,
                              ValidationFailure& failure) {
  const FieldTable table(module_fields(configuration));
  for (std::size_t index = 0; index < configuration.led_group_count; ++index) {
    const LedGroup& group = configuration.led_groups[index];
    if (!all_resolve(table, std::span(group.conditions).first(group.condition_count))) {
      return reject(failure, ValidationError::invalid_module, "led_groups.conditions");
    }
  }
  for (std::size_t device = 0; device < configuration.device_count; ++device) {
    const HardwareDeviceConfiguration& hardware = configuration.hardware[device];
    for (std::size_t index = 0; index < hardware.effect_count; ++index) {
      const LedEffect& effect = hardware.effects[index];
      if (!resolves(table, effect.source.binding)) {
        return reject(failure, ValidationError::invalid_module, "hardware.effects.source");
      }
      if (!resolves(table, effect.condition_source.binding)) {
        return reject(failure, ValidationError::invalid_module,
                      "hardware.effects.condition_source");
      }
      if (!all_resolve(table, std::span(effect.conditions).first(effect.condition_count))) {
        return reject(failure, ValidationError::invalid_module, "hardware.effects.conditions");
      }
    }
  }
  return true;
}

}
