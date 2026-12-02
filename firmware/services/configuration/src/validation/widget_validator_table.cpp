#include "value_rules.hpp"
#include "widget_validator.hpp"

namespace pitrig::configuration::validation {

bool Validator::table_widget(const TableWidgetConfiguration& config) {
  if (const std::string_view out_of_range = schema::range_error(config); !out_of_range.empty()) {
    return reject(failure_, ValidationError::invalid_widget, out_of_range);
  }
  for (std::size_t index = 0; index < config.row_count; ++index) {
    const telemetry::Handle handle =
        fields_.resolve(value_binding_view(config.rows[index].binding));
    if (!handle.valid() || handle.type != telemetry::ValueType::text) {
      return reject(failure_, ValidationError::invalid_widget, "rows");
    }
  }
  for (std::size_t index = 0; index < config.column_count; ++index) {
    const TableColumn& column = config.columns[index];
    if (!valid_font(column.font)) {
      return reject(failure_, ValidationError::invalid_widget, "columns");
    }
  }
  return frame(config.frame);
}

}
