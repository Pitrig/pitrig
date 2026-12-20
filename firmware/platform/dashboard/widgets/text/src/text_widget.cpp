#include "text_widget.hpp"

#include <algorithm>
#include <array>
#include <cstdint>
#include <string_view>

#include "dashboard_fonts.hpp"
#include "display.hpp"
#include "lvgl.h"
#include "number_transform.hpp"
#include "pitrig_features.hpp"
#include "telemetry_state.hpp"
#include "text_drawing.hpp"
#include "text_writer.hpp"
#include "time_transform.hpp"
#include "value_text.hpp"
#include "widget_binding.hpp"
#if PITRIG_DEBUG
#include "performance.hpp"
#endif

namespace pitrig::dashboard::text_widget {
namespace {

constexpr char kTag[] = "text_widget";

[[nodiscard]] bool complete(const WidgetBinding& binding) {
  if (binding.count == 0 || binding.count > binding.sources.size()) {
    return false;
  }
  for (std::size_t index = 0; index < binding.count; ++index) {
    if (binding.sources[index].read == nullptr || binding.sources[index].read_context == nullptr) {
      return false;
    }
  }
  return true;
}

void source_text_for(const configuration::ValueTransform& written, const SourceStyle& style,
                     const telemetry::TelemetryRead& unit, const telemetry::TelemetryRead& value,
                     std::array<char, telemetry::kTelemetryTextCapacity>& output) {
  if (style.labels != nullptr && value_text::label_value(written, *style.labels, value, output)) {
    return;
  }
  configuration::ValueTransform transform = written;
  if (style.units != nullptr) {
    value_text::convert_unit(*style.units, unit, transform);
  }
  if (!value_text::transform_value(transform, value, output)) {
    value_text::placeholder_value(transform, output);
  }
}

[[nodiscard]] telemetry::TelemetryRead unit_of(const State& state, const Source& source) {
  return source.style.units != nullptr && state.telemetry != nullptr
             ? state.telemetry->read(source.style.unit)
             : telemetry::TelemetryRead{};
}

void unavailable_text(const Config& config,
                      std::array<char, telemetry::kTelemetryTextCapacity>& output) {
  if (config.value.unavailable_text.front() != '\0') {
    value_text::copy_text(output, config.value.unavailable_text);
    return;
  }
  transformers::TextWriter writer(output);
  for (std::size_t index = 0; index < config.source_count; ++index) {
    std::array<char, telemetry::kTelemetryTextCapacity> part{};
    value_text::placeholder_value(config.sources[index].transform, part);
    if (!writer.append(transformers::text_view(part))) {
      return;
    }
  }
}

}

bool Collection::build(State& state, const Layout& layout, const Config& config,
                       const WidgetBinding& binding, const fonts::Registry& fonts) {
  const configuration::WidgetFrame& frame = config.frame;
  const lv_font_t* const value_font = fonts.resolve(config.value.font);
  if (value_font == nullptr) {
    return false;
  }
  std::array<char, telemetry::kTelemetryTextCapacity> unavailable{};
  unavailable_text(config, unavailable);
  const std::int32_t value_width =
      std::max<std::int32_t>(drawing::text_width_of(value_font, unavailable.data()),
                             lv_font_get_glyph_width(value_font, '8', '\0'));
  const std::int32_t value_height = lv_font_get_line_height(value_font);

  lv_obj_t* parent{};
  Rect bounds{};
  frame::Box box{};
  if (!frame::build(layout, frame, kTag, value_width, value_height, false, fonts, parent, bounds,
                    box)) {
    return false;
  }
  const std::int32_t title_height = box.caption_height;
  const bool has_title = title_height > 0;

  state.source_count = binding.count;
  for (std::size_t index = 0; index < binding.count; ++index) {
    state.sources[index] = {
        .read = binding.sources[index].read,
        .read_context = binding.sources[index].read_context,
        .style = binding.styles[index],
        .free_running = binding.sources[index].fast_updates,
    };
  }
  state.config = &config;
  state.telemetry = binding.telemetry;
  state.container = box.container;

  state.font = value_font;
  state.color = config.value.color;
  state.unavailable_color = config.value.unavailable_color;
  state.alignment = config.value.alignment;
  state.value_height = value_height;
  state.text_width = 0;
  state.offset_y = has_title ? title_height / 4 : 0;
  state.full_width = display::composition(lv_obj_get_display(state.container)).whole_rows;
  const lv_event_code_t draw_phase =
      box.background_fill != nullptr ? LV_EVENT_DRAW_POST_END : LV_EVENT_DRAW_MAIN_END;
  lv_obj_add_event_cb(state.container, &drawing::draw_value, draw_phase, &state);

  state.painter.configure(frame, box, config.value.color, &drawing::apply_value_color, &state);
  state.painter.bind(binding.condition.read, binding.condition.read_context);
  state.painter.bind_caption(binding.caption.read, binding.caption.read_context);
  return true;
}

void Collection::follow_state(State& state, const std::uintptr_t from, const std::uintptr_t to,
                              const std::size_t size) {
  state.painter.follow(from, to, size);
  frame::follow_pointer(state.config, from, to, size);
  for (Source& source : state.sources) {
    frame::follow_pointer(source.style.labels, from, to, size);
    frame::follow_pointer(source.style.units, from, to, size);
  }
}

void Collection::render_state(State& state) {
  const bool first_render = !state.initialized;
  const bool started = state.telemetry != nullptr && state.telemetry->started();
  std::array<telemetry::TelemetryRead, kMaximumSources> values{};
  bool changed = first_render || started != state.rendered_started;
  state.rendered_started = started;
  bool any_available = false;
  for (std::size_t index = 0; index < state.source_count; ++index) {
    Source& source = state.sources[index];
    values[index] = source.read(source.read_context);
    const std::uint64_t revision =
        std::max(values[index].revision, unit_of(state, source).revision);
    const bool revised = revision != source.rendered_revision;
    changed = changed || source.free_running || revised ||
              values[index].available != source.rendered_available;
#if PITRIG_DEBUG
    performance::value_source_read(index, revised, values[index].last_change_us);
#endif
    source.rendered_revision = revision;
    source.rendered_available = values[index].available;
    any_available = any_available || values[index].available;
  }

  state.painter.render();
  if (!changed) {
    return;
  }

  std::array<char, telemetry::kTelemetryTextCapacity> next{};
  transformers::TextWriter writer(next);
  for (std::size_t index = 0; index < state.source_count; ++index) {
    std::array<char, telemetry::kTelemetryTextCapacity> part{};
    const Source& source = state.sources[index];
    source_text_for(state.config->sources[index].transform, source.style, unit_of(state, source),
                    values[index], part);
    if (!writer.append(transformers::text_view(part))) {
      break;
    }
  }
  state.initialized = true;
  const bool unavailable = !any_available && started;
  if (unavailable) {
    next = {};
    unavailable_text(*state.config, next);
  }
  if (!first_render && state.displayed_text == next && state.showing_unavailable == unavailable) {
    return;
  }
  lv_area_t content{};
  lv_obj_get_content_coords(state.container, &content);
  const lv_area_t previous = drawing::value_area(state, content);
  state.displayed_text = next;
  state.showing_unavailable = unavailable;
  state.text_width =
      state.full_width ? 0 : drawing::text_width_of(state.font, state.displayed_text.data());
  drawing::invalidate_value(state, first_render ? nullptr : &previous);
#if PITRIG_DEBUG
  performance::value_rendered();
#endif
}

bool Collection::create(const Layout& layout, const std::span<const Config> configurations,
                        const std::span<const WidgetBinding> bindings,
                        const fonts::Registry& fonts) {
  if (layout.display == nullptr || configurations.size() != bindings.size()) {
    return false;
  }
  return build_all(bindings.size(), [&](State& state, const std::size_t index) {
    return complete(bindings[index]) &&
           build(state, layout, configurations[index], bindings[index], fonts);
  });
}

bool Collection::recreate(const std::size_t index, const Layout& layout,
                          const Config& configuration, const WidgetBinding& binding,
                          const fonts::Registry& fonts) {
  if (!complete(binding)) {
    return false;
  }
  return rebuild_one(
      index, [&](State& state) { return build(state, layout, configuration, binding, fonts); });
}

}
