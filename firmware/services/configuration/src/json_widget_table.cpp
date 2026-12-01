#include <string_view>

#include "configuration_schema_generated.hpp"
#include "json_readers.hpp"
#include "json_value_pipeline.hpp"
#include "json_widget_variants_internal.hpp"
#include "json_widgets.hpp"

namespace pitrig::configuration::json::variants {
namespace {

constexpr std::string_view kRowName = "widget.table.rows";
constexpr std::string_view kColumnName = "widget.table.columns";

[[nodiscard]] bool read_row(const cJSON* const object, TableRowSource& row,
                            ValidationFailure& failure) {
  return valid_object(object, schema::kTableRowSourceKeys, kRowName, failure) &&
         read_text(object, "binding", row.binding, kRowName, failure);
}

[[nodiscard]] bool read_column(const cJSON* const object, TableColumn& column,
                               ValidationFailure& failure) {
  const cJSON* const font = member(object, "font");
  return valid_object(object, schema::kTableColumnKeys, kColumnName, failure) &&
         read_integer(object, "cell", column.cell, kColumnName, failure) &&
         read_integer(object, "x_px", column.x_px, kColumnName, failure) &&
         read_integer(object, "width_px", column.width_px, kColumnName, failure) &&
         read_enum(object, "alignment", column.alignment, text_alignment_from_name, kColumnName,
                   failure) &&
         (font == nullptr || parse_font(font, column.font, failure)) &&
         read_color(object, "color", column.color, kColumnName, failure) &&
         read_boolean(object, "class_fill", column.class_fill, kColumnName, failure) &&
         read_integer(object, "state_cell", column.state_cell, kColumnName, failure) &&
         read_color(object, "state_0_color", column.state_0_color, kColumnName, failure) &&
         read_color(object, "state_1_color", column.state_1_color, kColumnName, failure) &&
         read_color(object, "state_2_color", column.state_2_color, kColumnName, failure);
}

[[nodiscard]] bool parse_colors(const cJSON* const object, TableWidgetConfiguration& config,
                                const std::string_view name, ValidationFailure& failure) {
  return read_color(object, "row_color", config.row_color, name, failure) &&
         read_color(object, "player_row_color", config.player_row_color, name, failure) &&
         read_color(object, "player_text_color", config.player_text_color, name, failure) &&
         read_color(object, "class_1_color", config.class_1_color, name, failure) &&
         read_color(object, "class_2_color", config.class_2_color, name, failure) &&
         read_color(object, "class_3_color", config.class_3_color, name, failure) &&
         read_color(object, "class_4_color", config.class_4_color, name, failure);
}

}

bool parse_table_widget(const cJSON* const object, TableWidgetConfiguration& config,
                        ValidationFailure& failure) {
  constexpr std::string_view kName = "widget.table";
  return valid_object(object, schema::kTableWidgetConfigurationKeys, kName, failure) &&
         parse_frame(object, config.frame, kName, failure) &&
         read_array(object, "rows", config.rows, config.row_count, kRowName,
                    ValidationError::out_of_range, failure,
                    [&](const cJSON* const row, TableRowSource& parsed) {
                      return read_row(row, parsed, failure);
                    }) &&
         read_array(object, "columns", config.columns, config.column_count, kColumnName,
                    ValidationError::out_of_range, failure,
                    [&](const cJSON* const column, TableColumn& parsed) {
                      return read_column(column, parsed, failure);
                    }) &&
         read_integer(object, "row_height_px", config.row_height_px, kName, failure) &&
         read_integer(object, "row_gap_px", config.row_gap_px, kName, failure) &&
         read_integer(object, "player_cell", config.player_cell, kName, failure) &&
         read_integer(object, "class_cell", config.class_cell, kName, failure) &&
         parse_colors(object, config, kName, failure);
}

}
