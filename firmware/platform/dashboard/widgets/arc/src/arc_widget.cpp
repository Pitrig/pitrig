#include "arc_widget.hpp"

#include <algorithm>
#include <cmath>

#include "arc_gradient.hpp"
#include "arc_needle.hpp"
#include "lvgl.h"
#include "value_conditions.hpp"
#include "widget_draw_buffer.hpp"
#include "widget_inner_box.hpp"
#include "widget_ring.hpp"

namespace pitrig::dashboard::arc_widget {
namespace {

constexpr char kTag[] = "arc_widget";

constexpr std::int32_t kSweepResolution = 1'000;

constexpr float kFullTurnGapDeg = 0.1F;

constexpr float kIndicatorChunkDeg = 30.0F;

constexpr std::int32_t kIndicatorInvalidateMarginPx = 2;

[[nodiscard]] float drawn_sector(const Config& config) {
  const auto sector = static_cast<float>(config.sector_deg);
  return sector >= 360.0F ? 360.0F - kFullTurnGapDeg : sector;
}

[[nodiscard]] bool same_on_display(const lv_obj_t* const object, const std::uint32_t first,
                                   const std::uint32_t second) {
  if (first == second) {
    return true;
  }
  return configuration::color_alpha(first) == configuration::color_alpha(second) &&
         lv_display_get_color_format(lv_obj_get_display(object)) == LV_COLOR_FORMAT_RGB565 &&
         lv_color_to_u16(lv_color_hex(first)) == lv_color_to_u16(lv_color_hex(second));
}

void invalidate_indicator(const State& state) {
  float left = lv_arc_get_angle_end(state.arc) - lv_arc_get_angle_start(state.arc);
  while (left < 0.0F) {
    left += 360.0F;
  }
  left = std::min(left, 360.0F);
  lv_area_t coords{};
  lv_obj_get_coords(state.arc, &coords);
  const std::int32_t radius = std::min(lv_area_get_width(&coords), lv_area_get_height(&coords)) / 2;
  const std::int32_t width = lv_obj_get_style_arc_width(state.arc, LV_PART_INDICATOR);
  const bool rounded = lv_obj_get_style_arc_rounded(state.arc, LV_PART_INDICATOR);
  float from = std::fmod(lv_arc_get_angle_start(state.arc) + 360.0F, 360.0F);
  while (left > 0.0F) {
    const float quarter_end = (std::floor(from / 90.0F) + 1.0F) * 90.0F;
    const float to = std::min({from + kIndicatorChunkDeg, quarter_end, from + left});
    lv_area_t area{};
    lv_draw_arc_get_area(coords.x1 + radius, coords.y1 + radius, static_cast<std::uint16_t>(radius),
                         std::floor(from), std::min(std::ceil(to), quarter_end), width, rounded,
                         &area);
    lv_area_increase(&area, kIndicatorInvalidateMarginPx, kIndicatorInvalidateMarginPx);
    (void)lv_obj_invalidate_area(state.arc, &area);
    left -= to - from;
    from = to >= 360.0F ? to - 360.0F : to;
  }
}

void apply_indicator_color(void* const context, const std::uint32_t rgb) {
  auto& state = *static_cast<State*>(context);
  if (state.gradient != nullptr) {
    lv_obj_set_style_arc_color(state.arc, lv_color_hex(rgb), LV_PART_INDICATOR);
    const bool ramped = rgb == state.fill_rgb;
    const lv_opa_t opa = ramped ? std::uint8_t{LV_OPA_COVER} : configuration::color_alpha(rgb);
    lv_obj_set_style_arc_opa(state.arc, opa, LV_PART_INDICATOR);
    lv_obj_set_style_arc_image_src(state.arc, ramped ? state.gradient : nullptr, LV_PART_INDICATOR);
    return;
  }
  const std::uint32_t drawn = state.indicator_rgb;
  state.indicator_rgb = rgb;
  lv_display_t* const display = lv_obj_get_display(state.arc);
  lv_display_enable_invalidation(display, false);
  lv_obj_set_style_arc_color(state.arc, lv_color_hex(rgb), LV_PART_INDICATOR);
  if (!state.needle) {
    lv_obj_set_style_arc_opa(state.arc, configuration::color_alpha(rgb), LV_PART_INDICATOR);
  }
  lv_display_enable_invalidation(display, true);
  if (!same_on_display(state.arc, drawn, rgb)) {
    invalidate_indicator(state);
  }
}

[[nodiscard]] bool attach_gradient(State& state, const Config& config, const std::int32_t side,
                                   const float sector_start, const float sector) {
  state.gradient =
      gradient::prepare({.side = side,
                         .thickness_px = config.thickness_px,
                         .start_deg = sector_start,
                         .sector_deg = sector,
                         .inverted = config.inverted,
                         .colours = fill::ramp(config.fill_color, config.fill_grad_mid_color,
                                               config.fill_grad_color)});
  if (state.gradient == nullptr) {
    return false;
  }
  lv_obj_add_event_cb(state.arc, &release_draw_buffer, LV_EVENT_DELETE, state.gradient);
  lv_obj_set_style_arc_opa(state.arc, LV_OPA_COVER, LV_PART_INDICATOR);
  lv_obj_set_style_arc_image_src(state.arc, state.gradient, LV_PART_INDICATOR);
  return true;
}

struct Ring {
  float radius{};
  std::int32_t left{};
  std::int32_t top{};
  std::int32_t side{};
};

[[nodiscard]] Ring resolve_ring(const Config& config, const std::int32_t inner_width,
                                const std::int32_t inner_height) {
  const ring::Centre centre = ring::resolve_config(config, inner_width, inner_height);
  const float side = 2.0F * centre.radius + static_cast<float>(config.thickness_px);
  return Ring{centre.radius, static_cast<std::int32_t>(std::lround(centre.x - side / 2.0F)),
              static_cast<std::int32_t>(std::lround(centre.y - side / 2.0F)),
              static_cast<std::int32_t>(std::lround(side))};
}

}

bool Collection::build(State& state, const Layout& layout, const Config& config,
                       const frame::ValueBinding& binding, const fonts::Registry& fonts) {
  Rect bounds{};
  frame::Box box{};
  if (!frame::build_box(layout, config.frame, kTag, fonts, bounds, box)) {
    return false;
  }
  state.container = box.container;
  state.read = binding.read;
  state.read_context = binding.read_context;
  state.range = config.range;
  state.inverted = config.inverted;
  state.free_running = binding.fast_updates;
  state.fill_rgb = config.fill_color;

  const InnerBox inner = inner_box(config.frame, bounds);
  const Ring ring = resolve_ring(config, inner.width, inner.height);
  const auto sector = static_cast<float>(config.sector_deg);
  const float sector_start = ring::sector_start(config.center_angle_deg, sector);

  state.arc = lv_arc_create(box.container);
  lv_obj_remove_style_all(state.arc);
  lv_obj_set_pos(state.arc, ring.left, ring.top);
  lv_obj_set_size(state.arc, ring.side, ring.side);
  lv_obj_set_clickable(state.arc, false);
  lv_obj_set_scrollable(state.arc, false);
  lv_arc_set_mode(state.arc, config.inverted ? LV_ARC_MODE_REVERSE : LV_ARC_MODE_NORMAL);
  lv_arc_set_bg_angles(state.arc, static_cast<lv_value_precise_t>(sector_start),
                       static_cast<lv_value_precise_t>(sector_start + drawn_sector(config)));
  lv_arc_set_range(state.arc, 0, kSweepResolution);
  lv_arc_set_value(state.arc, 0);
  lv_obj_set_style_arc_width(state.arc, config.thickness_px, LV_PART_MAIN);
  lv_obj_set_style_arc_width(state.arc, config.thickness_px, LV_PART_INDICATOR);
  lv_obj_set_style_arc_color(state.arc, lv_color_hex(config.fill_color), LV_PART_INDICATOR);
  lv_obj_set_style_arc_opa(state.arc, configuration::color_alpha(config.fill_color),
                           LV_PART_INDICATOR);
  const bool has_track = config.track_color != configuration::kTransparentColor;
  lv_obj_set_style_arc_color(state.arc, lv_color_hex(has_track ? config.track_color : 0x000000),
                             LV_PART_MAIN);
  lv_obj_set_style_arc_opa(state.arc, configuration::color_alpha(config.track_color),
                           LV_PART_MAIN);
  state.drawn_per_mille = -1;
  const bool ring_mark = config.mark == configuration::ArcMark::ring;
  if (config.mark == configuration::ArcMark::needle) {
    needle::build(state, config, ring.side, ring.radius, sector_start);
    state.painter.configure(config.frame, box, config.fill_color, &needle::apply_color, &state);
  } else {
    state.indicator_rgb = config.fill_color;
    state.painter.configure(config.frame, box, config.fill_color, &apply_indicator_color, &state);
  }
  if (ring_mark && config.fill_grad_color != configuration::kTransparentColor &&
      !attach_gradient(state, config, ring.side, sector_start, sector)) {
    return false;
  }
  state.painter.set_content_self_invalidating(ring_mark && state.gradient == nullptr);
  state.painter.bind(binding.condition_read, binding.condition_context);
  state.painter.bind_caption(binding.caption_read, binding.caption_context);
  return true;
}

void Collection::render_state(State& state) {
  const ValueUpdate update = take_value(state);
  state.painter.render();
  if (!update.changed) {
    return;
  }
  state.initialized = true;

  const std::optional<double> numeric = conditions::condition_value(update.value);
  const float fraction =
      conditions::range_fraction(numeric.has_value() ? *numeric : 0.0, state.range);
  const auto per_mille =
      static_cast<std::int32_t>(static_cast<float>(kSweepResolution) * fraction + 0.5F);
  if (!update.first_render && per_mille == state.drawn_per_mille) {
    return;
  }
  state.drawn_per_mille = per_mille;
  if (state.needle) {
    const float previous_x = state.tip_x;
    const float previous_y = state.tip_y;
    needle::point(state, static_cast<float>(per_mille) / static_cast<float>(kSweepResolution));
    needle::invalidate(state, previous_x, previous_y);
    return;
  }
  lv_arc_set_value(state.arc, per_mille);
}

}
