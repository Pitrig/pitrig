#pragma once

#include <algorithm>
#include <cstdint>

namespace pitrig::rgb_leds {

inline constexpr std::uint8_t kFullLevel = 255;

struct FadeState {
  std::uint64_t since_us{};
  std::uint8_t base{};
  bool lit{};
};

[[nodiscard]] inline std::uint8_t level_of(const FadeState& fade, const std::uint16_t fade_ms,
                                           const std::uint64_t now_us) {
  if (fade_ms == 0) {
    return fade.lit ? kFullLevel : 0;
  }
  const std::uint64_t moved =
      (now_us - fade.since_us) * kFullLevel / (static_cast<std::uint64_t>(fade_ms) * 1000);
  const std::uint64_t level = fade.lit ? std::min<std::uint64_t>(fade.base + moved, kFullLevel)
                                       : fade.base - std::min<std::uint64_t>(moved, fade.base);
  return static_cast<std::uint8_t>(level);
}

inline void turn(FadeState& fade, const bool lit, const std::uint16_t fade_ms,
                 const std::uint64_t now_us) {
  if (fade.lit != lit) {
    fade = {.since_us = now_us, .base = level_of(fade, fade_ms, now_us), .lit = lit};
  }
}

}
