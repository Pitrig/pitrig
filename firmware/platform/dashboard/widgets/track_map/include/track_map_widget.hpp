#pragma once

#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <span>

#include "application_configuration.hpp"
#include "dashboard_fonts.hpp"
#include "dashboard_layout.hpp"
#include "lvgl.h"
#include "track_map.hpp"
#include "widget_collection.hpp"
#include "widget_frame.hpp"
#include "widget_source_binding.hpp"

namespace pitrig::dashboard::track_map_widget {

inline constexpr std::size_t kMaximumInstances = configuration::kMaximumTrackMapWidgets;
inline constexpr std::size_t kClassColors = 4;
inline constexpr std::size_t kRoleCount = 7;
inline constexpr std::size_t kMaximumDamageAreas = 8;
inline constexpr std::int32_t kQuartersPerPixel = 4;
inline constexpr std::size_t kSpritePhases = kQuartersPerPixel * kQuartersPerPixel;

using Config = configuration::TrackMapWidgetConfiguration;
using SpriteSet = std::array<lv_draw_buf_t*, kSpritePhases>;

struct ScreenPoint {
  float x{};
  float y{};
};

inline constexpr float kPackedSteps = 16.0F;
inline constexpr float kPackedLimit = 32767.0F;

struct PackedPoint {
  std::int16_t x{};
  std::int16_t y{};
};

[[nodiscard]] inline std::int16_t packed_axis(const float value) {
  return static_cast<std::int16_t>(
      std::lround(std::clamp(value * kPackedSteps, -kPackedLimit, kPackedLimit)));
}

[[nodiscard]] inline PackedPoint packed(const ScreenPoint point) {
  return {packed_axis(point.x), packed_axis(point.y)};
}

[[nodiscard]] inline ScreenPoint unpacked(const PackedPoint point) {
  return {static_cast<float>(point.x) / kPackedSteps, static_cast<float>(point.y) / kPackedSteps};
}

struct Projection {
  std::array<PackedPoint, track_map::kMaximumTrackPoints> track{};
  std::array<PackedPoint, track_map::kMaximumPitPoints> pit{};
  std::array<std::uint16_t, track_map::kMaximumSectorStarts> sector_starts{};
  std::uint16_t track_count{};
  std::uint16_t pit_count{};
  std::uint16_t pit_from{};
  std::uint16_t pit_to{};
  std::uint16_t finish{};
  std::uint8_t sector_count{};
};

struct Style {
  std::uint32_t line_rgb{};
  std::uint32_t sector_mark_rgb{};
  std::uint32_t pit_lane_rgb{};
  std::uint32_t finish_rgb{};
  std::uint32_t car_rgb{};
  std::uint32_t player_rgb{};
  std::uint32_t player_border_rgb{};
  std::uint32_t pit_car_rgb{};
  std::array<std::uint32_t, kRoleCount> role_rgb{};
  std::array<std::uint32_t, kClassColors> class_rgb{};
  std::uint16_t line_width{};
  std::uint16_t car_size{};
  std::uint16_t player_size{};
  std::uint16_t rotation_deg{};
  std::uint16_t refresh_ms{};
  bool fit_rotation{};
  bool follow{};
  float zoom{1.0F};
  float zoom_out_from{};
  float zoom_out_to{};
  float zoom_out_share{};
  std::uint32_t position_rgb{};
  std::uint32_t player_position_rgb{};
};

struct Dot {
  std::int16_t x_quarters{};
  std::int16_t y_quarters{};
  std::uint32_t rgb{};
  lv_opa_t opa{};
  bool player{};
  std::uint8_t position{};
  std::uint16_t fraction{};

  [[nodiscard]] bool operator==(const Dot&) const = default;
};

struct DamagedDot {
  std::uint16_t fraction{};
  lv_area_t area{};
};

struct Sprites {
  SpriteSet car{};
  SpriteSet car_halo{};
  SpriteSet player{};
  SpriteSet player_ring{};
};

struct State {
  frame::Painter painter{};
  lv_obj_t* container{};
  lv_obj_t* canvas{};
  const track_map::Service* service{};
  const lv_font_t* position_font{};
  frame::ValueReadCallback speed_read{};
  void* speed_context{};
  Style style{};
  Sprites sprites{};
  Projection projection{};
  std::array<Dot, track_map::kMaximumCars> dots{};
  std::size_t dot_count{};
  std::int32_t width{};
  std::int32_t height{};
  std::uint32_t background_color{};
  std::uint32_t background_rgb{};
  std::uint32_t override_rgb{};
  std::uint32_t generation{};
  std::uint32_t refreshed_at{};
  ScreenPoint focus{};
  float magnify{1.0F};
  bool outline_dirty{};
};

class Collection final : public frame::Collection<Collection, State, kMaximumInstances> {
 public:
  using Base = frame::Collection<Collection, State, kMaximumInstances>;

  [[nodiscard]] bool create(const Layout& layout, std::span<const Config> configurations,
                            std::span<const frame::ValueBinding> bindings,
                            const fonts::Registry& fonts, const track_map::Service* service);
  [[nodiscard]] bool recreate(std::size_t index, const Layout& layout, const Config& configuration,
                              const frame::ValueBinding& binding, const fonts::Registry& fonts,
                              const track_map::Service* service);

 private:
  friend Base;

  void render_state(State& state);
  void refresh_outline(State& state);
  void refresh_cars(State& state);
  void follow_player(State& state, std::span<const track_map::Car> cars);
  [[nodiscard]] bool build(State& state, const Layout& layout, const Config& configuration,
                           const frame::ValueBinding& binding, const fonts::Registry& fonts,
                           const track_map::Service* service);

  track_map::Outline outline_{};
  std::array<track_map::Car, track_map::kMaximumCars> cars_{};
  std::array<Dot, track_map::kMaximumCars> placed_{};
  std::array<DamagedDot, track_map::kMaximumCars> damaged_{};
};

}
