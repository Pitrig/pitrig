#include "table_widget.hpp"

#include <algorithm>

#include "logger.hpp"
#include "widget_inner_box.hpp"

namespace pitrig::dashboard::table_widget {
namespace {

constexpr char kTag[] = "table_widget";

[[nodiscard]] lv_text_align_t text_align(const configuration::TextAlignment alignment) {
  switch (alignment) {
    case configuration::TextAlignment::top_left:
    case configuration::TextAlignment::left:
    case configuration::TextAlignment::bottom_left:
      return LV_TEXT_ALIGN_LEFT;
    case configuration::TextAlignment::top_right:
    case configuration::TextAlignment::right:
    case configuration::TextAlignment::bottom_right:
      return LV_TEXT_ALIGN_RIGHT;
    default:
      return LV_TEXT_ALIGN_CENTER;
  }
}

[[nodiscard]] Look look_of(const Config& config, const fonts::Registry& fonts) {
  Look look{
      .class_rgb = {config.class_1_color, config.class_2_color, config.class_3_color,
                    config.class_4_color},
      .row_rgb = config.row_color,
      .player_row_rgb = config.player_row_color,
      .player_text_rgb = config.player_text_color,
      .row_height = config.row_height_px,
      .row_gap = config.row_gap_px,
      .column_count = config.column_count,
      .player_cell = config.player_cell,
      .class_cell = config.class_cell,
  };
  for (std::size_t index = 0; index < config.column_count; ++index) {
    const configuration::TableColumn& column = config.columns[index];
    look.columns[index] = {
        .cell = column.cell,
        .x = column.x_px,
        .width = column.width_px,
        .align = text_align(column.alignment),
        .font = fonts.resolve(column.font),
        .rgb = column.color,
        .class_fill = column.class_fill,
        .state_cell = column.state_cell,
        .state_rgb = {column.state_0_color, column.state_1_color, column.state_2_color},
    };
  }
  return look;
}

[[nodiscard]] Row row_from(const telemetry::TelemetryRead& read) {
  Row row{.revision = read.revision};
  row.shown = read.available && read.value.source_text.front() != '\0';
  if (row.shown) {
    row.text = read.value.source_text;
  }
  return row;
}

}

bool Binder::bind(const std::span<const Config> configurations,
                  const telemetry::ITelemetryRegistry& registry,
                  const telemetry::ITelemetryReader& telemetry,
                  const frame::ModifierReaders& modifier_readers) {
  if (configurations.size() > rows_.size() ||
      !frames_.bind(configurations, registry, telemetry, modifier_readers)) {
    return false;
  }
  for (std::size_t index = 0; index < configurations.size(); ++index) {
    const Config& config = configurations[index];
    rows_[index] = {};
    for (std::size_t row = 0; row < config.row_count; ++row) {
      bool fast = false;
      if (!frame::bind_source(configuration::value_binding_view(config.rows[row].binding), 0, {},
                              registry, telemetry, modifier_readers, nullptr,
                              contexts_[index][row], rows_[index][row].read,
                              rows_[index][row].context, fast)) {
        return false;
      }
    }
  }
  return true;
}

bool Collection::build(State& state, const Layout& layout, const Config& config,
                       const frame::ValueBinding& binding, const fonts::Registry& fonts,
                       const RowReads& reads) {
  lv_obj_t* parent{};
  Rect bounds{};
  frame::Box box{};
  if (!frame::build(layout, config.frame, kTag, 0, 0, false, fonts, parent, bounds, box)) {
    return false;
  }
  state.container = box.container;
  state.look = look_of(config, fonts);
  state.reads = reads;
  state.row_count = config.row_count;
  state.painter.configure(config.frame, box, configuration::kTransparentColor, nullptr, nullptr);
  state.painter.bind(binding.condition_read, binding.condition_context);
  state.painter.bind_caption(binding.caption_read, binding.caption_context);
  const std::int32_t reserve =
      corner_reserve(config.frame.border.radius_px, config.frame.border.width_px);
  const InnerBox inner = inner_box(config.frame, bounds, reserve);
  state.body = lv_obj_create(box.container);
  if (state.body == nullptr) {
    log::error(kTag, "Failed to create the table body");
    return false;
  }
  lv_obj_remove_style_all(state.body);
  lv_obj_set_scrollable(state.body, false);
  lv_obj_set_clickable(state.body, false);
  lv_obj_set_pos(state.body, reserve, reserve);
  lv_obj_set_size(state.body, inner.width, inner.height);
  lv_obj_add_event_cb(state.body, &draw_rows, LV_EVENT_DRAW_MAIN_END, &state);
  return true;
}

bool Collection::create(const Layout& layout, const std::span<const Config> configurations,
                        const std::span<const frame::ValueBinding> bindings,
                        const fonts::Registry& fonts, const Binder& binder) {
  if (layout.display == nullptr || configurations.size() != bindings.size()) {
    return false;
  }
  return build_all(bindings.size(), [&](State& state, const std::size_t index) {
    return build(state, layout, configurations[index], bindings[index], fonts, binder.rows(index));
  });
}

bool Collection::recreate(const std::size_t index, const Layout& layout,
                          const Config& configuration, const frame::ValueBinding& binding,
                          const fonts::Registry& fonts, const Binder& binder) {
  return rebuild_one(index, [&](State& state) {
    return build(state, layout, configuration, binding, fonts, binder.rows(index));
  });
}

void Collection::render_state(State& state) {
  state.painter.render();
  if (state.body == nullptr) {
    return;
  }
  lv_area_t origin{};
  lv_obj_get_coords(state.body, &origin);
  const std::int32_t pitch = state.look.row_height + state.look.row_gap;
  for (std::size_t index = 0; index < state.row_count; ++index) {
    const RowRead& source = state.reads[index];
    if (source.read == nullptr) {
      continue;
    }
    const Row next = row_from(source.read(source.context));
    Row& shown = state.rows[index];
    if (next.revision == shown.revision && next.shown == shown.shown) {
      continue;
    }
    shown = next;
    const std::int32_t top = origin.y1 + static_cast<std::int32_t>(index) * pitch;
    const lv_area_t area{origin.x1, top, origin.x2, top + state.look.row_height - 1};
    lv_obj_invalidate_area(state.body, &area);
  }
}

}
