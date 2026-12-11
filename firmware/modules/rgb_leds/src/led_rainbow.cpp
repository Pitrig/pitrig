#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>

#include "led_paint.hpp"

namespace pitrig::rgb_leds {
namespace {

constexpr std::size_t kEvenSteps = 192;
constexpr std::size_t kSamples = 384;
constexpr float kLampGamma = 2.2F;

using Lab = std::array<float, 3>;

[[nodiscard]] led::Color hue_color(const float turn) {
  const float hue = (turn - std::floor(turn)) * 6.0F;
  const int sector = std::min(static_cast<int>(hue), 5);
  const auto rise = static_cast<std::uint8_t>((hue - sector) * 255.0F);
  const auto fall = static_cast<std::uint8_t>(255 - rise);
  switch (sector) {
    case 0:
      return {255, rise, 0};
    case 1:
      return {fall, 255, 0};
    case 2:
      return {0, 255, rise};
    case 3:
      return {0, fall, 255};
    case 4:
      return {rise, 0, 255};
    default:
      return {255, 0, fall};
  }
}

[[nodiscard]] float light(const std::uint8_t channel) {
  return std::pow(static_cast<float>(channel) / 255.0F, kLampGamma);
}

[[nodiscard]] Lab perceived(const float turn) {
  const led::Color color = hue_color(turn);
  const float red = light(color.red);
  const float green = light(color.green);
  const float blue = light(color.blue);
  const float l = std::cbrt(0.4122214708F * red + 0.5363325363F * green + 0.0514459929F * blue);
  const float m = std::cbrt(0.2119034982F * red + 0.6806995451F * green + 0.1073969566F * blue);
  const float s = std::cbrt(0.0883024619F * red + 0.2817188376F * green + 0.6299787005F * blue);
  return {0.2104542553F * l + 0.7936177850F * m - 0.0040720468F * s,
          1.9779984951F * l - 2.4285922050F * m + 0.4505937099F * s,
          0.0259040371F * l + 0.7827717662F * m - 0.8086757660F * s};
}

[[nodiscard]] float distance(const Lab& from, const Lab& to) {
  return std::hypot(from[0] - to[0], from[1] - to[1], from[2] - to[2]);
}

[[nodiscard]] float sample_turn(const std::size_t sample) {
  return static_cast<float>(sample) / static_cast<float>(kSamples);
}

[[nodiscard]] std::array<float, kEvenSteps + 1> even_steps() {
  float total = 0.0F;
  Lab previous = perceived(0.0F);
  for (std::size_t sample = 1; sample <= kSamples; ++sample) {
    const Lab next = perceived(sample_turn(sample));
    total += distance(previous, next);
    previous = next;
  }
  std::array<float, kEvenSteps + 1> steps{};
  steps[kEvenSteps] = 1.0F;
  float travelled = 0.0F;
  std::size_t step = 1;
  previous = perceived(0.0F);
  for (std::size_t sample = 1; sample <= kSamples && step < kEvenSteps; ++sample) {
    const Lab next = perceived(sample_turn(sample));
    const float length = distance(previous, next);
    while (step < kEvenSteps &&
           travelled + length >= total * static_cast<float>(step) / kEvenSteps) {
      const float into =
          length > 0.0F ? (total * static_cast<float>(step) / kEvenSteps - travelled) / length
                        : 0.0F;
      steps[step++] = sample_turn(sample - 1) + into / static_cast<float>(kSamples);
    }
    travelled += length;
    previous = next;
  }
  return steps;
}

[[nodiscard]] float evened(const float turn) {
  static const std::array<float, kEvenSteps + 1> steps = even_steps();
  const float place = (turn - std::floor(turn)) * static_cast<float>(kEvenSteps);
  const std::size_t step = std::min(static_cast<std::size_t>(place), kEvenSteps - 1);
  const float into = place - static_cast<float>(step);
  return steps[step] + (steps[step + 1] - steps[step]) * into;
}

}

led::Color wheel(const float turn) { return hue_color(evened(turn)); }

}
