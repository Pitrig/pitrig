#include <cmath>
#include <cstddef>
#include <cstdint>
#include <span>

#include "application_configuration.hpp"
#include "track_map_drawing.hpp"
#include "track_map_projection.hpp"

namespace pitrig::dashboard::track_map_widget::drawing {
namespace {

constexpr float kFarOutsidePx = 2000.0F;

[[nodiscard]] std::uint32_t car_color(const Style& style, const track_map::Car& car) {
  const auto role = static_cast<std::size_t>(car.role);
  if (role < style.role_rgb.size() && painted(style.role_rgb[role])) {
    return style.role_rgb[role];
  }
  if (car.car_class >= 1 && car.car_class <= kClassColors &&
      painted(style.class_rgb[car.car_class - 1U])) {
    return style.class_rgb[car.car_class - 1U];
  }
  return style.car_rgb;
}

[[nodiscard]] ScreenPoint place(const State& state, const track_map::Car& car) {
  ScreenPoint point{};
  if (car.pit && painted(state.style.pit_lane_rgb) &&
      projection::on_pit_lane(state.projection, car.fraction, point)) {
    return point;
  }
  return projection::on_track(state.projection, car.fraction);
}

[[nodiscard]] bool far_outside(const State& state, const ScreenPoint point) {
  return point.x < -kFarOutsidePx || point.y < -kFarOutsidePx ||
         point.x > static_cast<float>(state.width) + kFarOutsidePx ||
         point.y > static_cast<float>(state.height) + kFarOutsidePx;
}

[[nodiscard]] Dot dot_of(const State& state, const track_map::Car& car, const ScreenPoint point,
                         const std::uint8_t position) {
  constexpr auto kQuarters = static_cast<float>(kQuartersPerPixel);
  Dot dot{
      .x_quarters = static_cast<std::int16_t>(std::lround(point.x * kQuarters)),
      .y_quarters = static_cast<std::int16_t>(std::lround(point.y * kQuarters)),
      .rgb = car_color(state.style, car),
      .opa = LV_OPA_COVER,
      .player = car.role == track_map::CarRole::player,
      .position = position,
      .fraction = static_cast<std::uint16_t>(static_cast<std::uint32_t>(std::lround(car.fraction)) &
                                             (track_map::kLapUnits - 1)),
  };
  if (dot.player) {
    dot.rgb = state.style.player_rgb;
  } else if (car.pit) {
    if (painted(state.style.pit_car_rgb)) {
      dot.rgb = state.style.pit_car_rgb;
    } else {
      dot.opa = LV_OPA_50;
    }
  }
  return dot;
}

}

ScreenPoint car_place(const State& state, const track_map::Car& car) { return place(state, car); }

std::size_t place_cars(const State& state, const std::span<const track_map::Car> cars,
                       const std::span<Dot> dots) {
  const bool numbered = painted(state.style.position_rgb) && state.position_font != nullptr &&
                        state.service != nullptr && state.service->ordered();
  std::size_t count = 0;
  const track_map::Car* player = nullptr;
  std::uint8_t player_position = 0;
  for (std::size_t index = 0; index < cars.size(); ++index) {
    const track_map::Car& car = cars[index];
    const auto position = static_cast<std::uint8_t>(numbered ? index + 1 : 0);
    if (car.role == track_map::CarRole::player) {
      player = &car;
      player_position = position;
      continue;
    }
    const ScreenPoint point = projection::shown(state, place(state, car));
    if (count + 1 < dots.size() && !far_outside(state, point)) {
      dots[count++] = dot_of(state, car, point, position);
    }
  }
  if (player != nullptr && count < dots.size()) {
    const ScreenPoint point = projection::shown(state, place(state, *player));
    dots[count++] = dot_of(state, *player, point, player_position);
  }
  return count;
}

}
