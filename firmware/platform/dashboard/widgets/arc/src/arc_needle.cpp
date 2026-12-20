#include "arc_needle.hpp"

#include <algorithm>
#include <cmath>
#include <numbers>

#include "lvgl.h"

namespace pitrig::dashboard::arc_widget::needle {
namespace {

constexpr float kInvalidateMargin = 1.0F;

[[nodiscard]] std::int32_t area_start(const float lowest, const float margin) {
  return static_cast<std::int32_t>(std::floor(lowest - margin));
}

[[nodiscard]] std::int32_t area_end(const float highest, const float margin) {
  return static_cast<std::int32_t>(std::ceil(highest + margin));
}

[[nodiscard]] lv_point_precise_t needle_point(const lv_area_t& coords, const float x,
                                              const float y) {
  return {static_cast<lv_value_precise_t>(static_cast<float>(coords.x1) + x),
          static_cast<lv_value_precise_t>(static_cast<float>(coords.y1) + y)};
}

void draw_needle(lv_event_t* const event) {
  auto* const state = static_cast<State*>(lv_event_get_user_data(event));
  lv_layer_t* const layer = lv_event_get_layer(event);
  if (state == nullptr || layer == nullptr || state->arc == nullptr) {
    return;
  }
  lv_area_t coords{};
  lv_obj_get_coords(state->arc, &coords);
  lv_draw_line_dsc_t dsc{};
  lv_draw_line_dsc_init(&dsc);
  dsc.base.layer = layer;
  dsc.color = lv_color_hex(state->needle_rgb);
  dsc.width = state->needle_width;
  dsc.opa = configuration::color_alpha(state->needle_rgb);
  dsc.round_start = 1;
  dsc.round_end = 1;
  dsc.p1 = needle_point(coords, state->centre_x, state->centre_y);
  dsc.p2 = needle_point(coords, state->tip_x, state->tip_y);
  lv_draw_line(layer, &dsc);
}

void extend_needle_area(lv_event_t* const event) {
  auto* const state = static_cast<State*>(lv_event_get_user_data(event));
  auto* const size = static_cast<std::int32_t*>(lv_event_get_param(event));
  if (state != nullptr && size != nullptr && *size < state->needle_width) {
    *size = state->needle_width;
  }
}

}

void point(State& state, const float fraction) {
  const float swept = std::clamp(fraction, 0.0F, 1.0F);
  const float degrees =
      state.sector_start_deg + state.sector_deg * (state.inverted ? 1.0F - swept : swept);
  const float radians = degrees * std::numbers::pi_v<float> / 180.0F;
  state.tip_x = state.centre_x + state.needle_radius * std::cos(radians);
  state.tip_y = state.centre_y + state.needle_radius * std::sin(radians);
}

void invalidate(const State& state, const float previous_x, const float previous_y) {
  const float margin = static_cast<float>(state.needle_width) + kInvalidateMargin;
  lv_area_t coords{};
  lv_obj_get_coords(state.arc, &coords);
  const lv_area_t area = {
      coords.x1 + area_start(std::min({state.centre_x, previous_x, state.tip_x}), margin),
      coords.y1 + area_start(std::min({state.centre_y, previous_y, state.tip_y}), margin),
      coords.x1 + area_end(std::max({state.centre_x, previous_x, state.tip_x}), margin),
      coords.y1 + area_end(std::max({state.centre_y, previous_y, state.tip_y}), margin)};
  (void)lv_obj_invalidate_area(state.arc, &area);
}

void apply_color(void* const context, const std::uint32_t rgb) {
  static_cast<State*>(context)->needle_rgb = rgb;
}

void build(State& state, const Config& config, const std::int32_t side, const float radius,
           const float sector_start) {
  lv_obj_set_style_arc_opa(state.arc, LV_OPA_TRANSP, LV_PART_INDICATOR);
  state.needle = true;
  state.needle_rgb = config.fill_color;
  state.needle_width = config.thickness_px;
  state.centre_x = static_cast<float>(side) / 2.0F;
  state.centre_y = static_cast<float>(side) / 2.0F;
  state.needle_radius = radius;
  state.sector_start_deg = sector_start;
  state.sector_deg = static_cast<float>(config.sector_deg);
  point(state, 0.0F);
  lv_obj_add_event_cb(state.arc, &draw_needle, LV_EVENT_DRAW_MAIN_END, &state);
  lv_obj_add_event_cb(state.arc, &extend_needle_area, LV_EVENT_REFR_EXT_DRAW_SIZE, &state);
  lv_obj_refresh_ext_draw_size(state.arc);
}

}
