#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <cstdint>

#include "led_paint.hpp"

namespace pitrig::rgb_leds {
namespace {

constexpr std::size_t kSectors = 6;
constexpr std::size_t kQuarters = 4;
constexpr std::size_t kParts = kSectors * kQuarters;
constexpr std::size_t kEvenSteps = 192;
constexpr std::size_t kSamples = 768;
constexpr float kLampGamma = 2.2F;
constexpr float kFullTurn = 6.28318531F;

struct Emitter {
  float x;
  float y;
  float millicandela;
};

constexpr std::array<Emitter, 3> kEmitters{
    {{0.6961F, 0.3038F, 405.0F}, {0.1022F, 0.8285F, 690.0F}, {0.1332F, 0.0435F, 190.0F}}};

constexpr std::array<led::Color, kSectors> kKeys{
    {{255, 0, 0}, {255, 255, 0}, {0, 255, 0}, {0, 255, 255}, {0, 0, 255}, {255, 0, 255}}};

using Triple = std::array<float, 3>;
using Matrix = std::array<Triple, 3>;
using KeyHues = std::array<float, kSectors>;

constexpr Matrix kXyzToCones{{{0.8189330101F, 0.3618667424F, -0.1288597137F},
                              {0.0329845436F, 0.9293118715F, 0.0361456387F},
                              {0.0482003018F, 0.2643662691F, 0.6338517070F}}};

constexpr Matrix light_to_cones() {
  float total = 0.0F;
  for (const Emitter& emitter : kEmitters) {
    total += emitter.millicandela;
  }
  Matrix matrix{};
  for (std::size_t channel = 0; channel < kEmitters.size(); ++channel) {
    const Emitter& emitter = kEmitters[channel];
    const float luminance = emitter.millicandela / total;
    const Triple xyz{emitter.x / emitter.y * luminance, luminance,
                     (1.0F - emitter.x - emitter.y) / emitter.y * luminance};
    for (std::size_t row = 0; row < matrix.size(); ++row) {
      matrix[row][channel] = kXyzToCones[row][0] * xyz[0] + kXyzToCones[row][1] * xyz[1] +
                             kXyzToCones[row][2] * xyz[2];
    }
  }
  return matrix;
}

constexpr Matrix kLightToCones = light_to_cones();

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

[[nodiscard]] Triple perceived(const led::Color color) {
  const Triple lamp{light(color.red), light(color.green), light(color.blue)};
  Triple cone{};
  for (std::size_t row = 0; row < cone.size(); ++row) {
    cone[row] = std::cbrt(kLightToCones[row][0] * lamp[0] + kLightToCones[row][1] * lamp[1] +
                          kLightToCones[row][2] * lamp[2]);
  }
  return {0.2104542553F * cone[0] + 0.7936177850F * cone[1] - 0.0040720468F * cone[2],
          1.9779984951F * cone[0] - 2.4285922050F * cone[1] + 0.4505937099F * cone[2],
          0.0259040371F * cone[0] + 0.7827717662F * cone[1] - 0.8086757660F * cone[2]};
}

[[nodiscard]] float hue_of(const led::Color color) {
  const Triple lab = perceived(color);
  return std::atan2(lab[2], lab[1]);
}

[[nodiscard]] float wrapped(const float angle) {
  return angle - kFullTurn * std::round(angle / kFullTurn);
}

[[nodiscard]] float sample_turn(const float sample) {
  return sample / static_cast<float>(kSamples);
}

[[nodiscard]] KeyHues key_hues() {
  KeyHues hues{};
  for (std::size_t sector = 0; sector < kSectors; ++sector) {
    hues[sector] = hue_of(kKeys[sector]);
  }
  return hues;
}

[[nodiscard]] std::size_t part_of(const std::size_t sample, const KeyHues& keys) {
  const float turn = sample_turn(static_cast<float>(sample) + 0.5F);
  const std::size_t sector =
      std::min(static_cast<std::size_t>(turn * static_cast<float>(kSectors)), kSectors - 1);
  const float span = wrapped(keys[(sector + 1) % kSectors] - keys[sector]);
  const float done = wrapped(hue_of(hue_color(turn)) - keys[sector]) / span;
  const float quarter =
      std::clamp(done * static_cast<float>(kQuarters), 0.0F, static_cast<float>(kQuarters - 1));
  return sector * kQuarters + static_cast<std::size_t>(quarter);
}

template <typename Visit>
void walk_samples(const KeyHues& keys, Visit&& visit) {
  Triple previous = perceived(hue_color(0.0F));
  for (std::size_t sample = 0; sample < kSamples; ++sample) {
    const Triple next = perceived(hue_color(sample_turn(static_cast<float>(sample + 1))));
    const float length = std::hypot(next[0] - previous[0], next[1] - previous[1],
                                    next[2] - previous[2]);
    visit(sample, length, part_of(sample, keys));
    previous = next;
  }
}

[[nodiscard]] std::array<float, kEvenSteps + 1> even_steps() {
  const KeyHues keys = key_hues();
  std::array<float, kParts> parts{};
  walk_samples(keys, [&parts](std::size_t, const float length, const std::size_t part) {
    parts[part] += length;
  });
  constexpr float kStepShare = static_cast<float>(kParts) / static_cast<float>(kEvenSteps);
  std::array<float, kEvenSteps + 1> steps{};
  steps[kEvenSteps] = 1.0F;
  float travelled = 0.0F;
  std::size_t step = 1;
  walk_samples(keys, [&](const std::size_t sample, const float length, const std::size_t part) {
    const float share = length / parts[part];
    while (step < kEvenSteps && travelled + share >= kStepShare * static_cast<float>(step)) {
      const float into =
          share > 0.0F ? (kStepShare * static_cast<float>(step) - travelled) / share : 0.0F;
      steps[step++] = sample_turn(static_cast<float>(sample) + into);
    }
    travelled += share;
  });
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

void prepare_wheel() { static_cast<void>(evened(0.0F)); }

}
