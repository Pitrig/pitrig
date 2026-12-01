#include <algorithm>
#include <array>
#include <charconv>
#include <string_view>

#include "table_widget.hpp"

namespace pitrig::dashboard::table_widget {
namespace {

constexpr char kSeparator = '|';
constexpr std::size_t kMaximumCells = 16;
constexpr std::int32_t kFillRadius = 3;

using Cells = std::array<std::string_view, kMaximumCells>;

[[nodiscard]] bool painted(const std::uint32_t rgb) {
  return rgb != configuration::kTransparentColor;
}

[[nodiscard]] Cells cells_of(const telemetry::TextValue& text) {
  Cells cells{};
  const auto end = std::find(text.begin(), text.end(), '\0');
  std::string_view row{text.data(), static_cast<std::size_t>(end - text.begin())};
  for (std::size_t index = 0; index < cells.size(); ++index) {
    const std::size_t next = row.find(kSeparator);
    cells[index] = row.substr(0, next);
    if (next == std::string_view::npos) {
      break;
    }
    row.remove_prefix(next + 1);
  }
  return cells;
}

[[nodiscard]] std::string_view cell(const Cells& cells, const std::uint8_t number) {
  return number >= 1 && number <= cells.size() ? cells[number - 1U] : std::string_view{};
}

[[nodiscard]] bool index_of(const Cells& cells, const std::uint8_t number, unsigned& index) {
  const std::string_view text = cell(cells, number);
  return !text.empty() &&
         std::from_chars(text.data(), text.data() + text.size(), index).ec == std::errc{};
}

[[nodiscard]] std::uint32_t class_rgb(const Look& look, const Cells& cells) {
  unsigned index = 0;
  if (!index_of(cells, look.class_cell, index) || index == 0) {
    return configuration::kTransparentColor;
  }
  return look.class_rgb[std::min<std::size_t>(index, kClassColors) - 1U];
}

[[nodiscard]] std::uint32_t state_rgb(const Column& column, const Cells& cells) {
  unsigned index = 0;
  if (column.state_cell == 0 || !index_of(cells, column.state_cell, index) ||
      index >= kStateColors) {
    return configuration::kTransparentColor;
  }
  return column.state_rgb[index];
}

void fill(lv_layer_t* const layer, const lv_area_t& area, const std::uint32_t rgb,
          const std::int32_t radius) {
  lv_draw_rect_dsc_t descriptor;
  lv_draw_rect_dsc_init(&descriptor);
  descriptor.bg_color = lv_color_hex(rgb);
  descriptor.bg_opa = configuration::color_alpha(rgb);
  descriptor.radius = radius;
  lv_draw_rect(layer, &descriptor, &area);
}

void write(lv_layer_t* const layer, const Column& column, const std::string_view text,
           const std::uint32_t rgb, const lv_area_t& area) {
  if (text.empty() || column.font == nullptr) {
    return;
  }
  lv_draw_label_dsc_t descriptor;
  lv_draw_label_dsc_init(&descriptor);
  descriptor.font = column.font;
  descriptor.color = lv_color_hex(rgb);
  descriptor.opa = configuration::color_alpha(rgb);
  descriptor.align = column.align;
  std::array<char, telemetry::kTelemetryTextCapacity> copy{};
  std::copy_n(text.begin(), std::min(text.size(), copy.size() - 1), copy.begin());
  descriptor.text = copy.data();
  descriptor.text_local = 1;
  const std::int32_t line = lv_font_get_line_height(column.font);
  const std::int32_t top = area.y1 + (lv_area_get_height(&area) - line) / 2;
  const lv_area_t box{area.x1, top, area.x2, top + line - 1};
  lv_draw_label(layer, &descriptor, &box);
}

void draw_row(lv_layer_t* const layer, const State& state, const Row& row, const lv_area_t& area) {
  const Look& look = state.look;
  const Cells cells = cells_of(row.text);
  const bool player = look.player_cell != 0 && cell(cells, look.player_cell) == "1";
  const std::uint32_t background =
      player && painted(look.player_row_rgb) ? look.player_row_rgb : look.row_rgb;
  if (painted(background)) {
    fill(layer, area, background, 0);
  }
  const std::uint32_t by_class = class_rgb(look, cells);
  for (std::size_t index = 0; index < look.column_count; ++index) {
    const Column& column = look.columns[index];
    const lv_area_t box{area.x1 + column.x, area.y1, area.x1 + column.x + column.width - 1,
                        area.y2};
    if (column.class_fill && painted(by_class)) {
      fill(layer, box, by_class, kFillRadius);
    }
    const std::uint32_t by_state = state_rgb(column, cells);
    const std::uint32_t rgb = painted(by_state) ? by_state
                              : player && !column.class_fill && painted(look.player_text_rgb)
                                  ? look.player_text_rgb
                                  : column.rgb;
    write(layer, column, cell(cells, column.cell), rgb, box);
  }
}

}

void draw_rows(lv_event_t* const event) {
  const auto& state = *static_cast<const State*>(lv_event_get_user_data(event));
  lv_layer_t* const layer = lv_event_get_layer(event);
  if (layer == nullptr || state.body == nullptr) {
    return;
  }
  lv_area_t origin{};
  lv_obj_get_coords(state.body, &origin);
  const std::int32_t pitch = state.look.row_height + state.look.row_gap;
  for (std::size_t index = 0; index < state.row_count; ++index) {
    const Row& row = state.rows[index];
    if (!row.shown) {
      continue;
    }
    const std::int32_t top = origin.y1 + static_cast<std::int32_t>(index) * pitch;
    const lv_area_t area{origin.x1, top, origin.x2, top + state.look.row_height - 1};
    draw_row(layer, state, row, area);
  }
}

}
