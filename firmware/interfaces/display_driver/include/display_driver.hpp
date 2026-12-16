#pragma once

#include <cstddef>
#include <cstdint>
#include <span>

#include "display_color_profile.hpp"

namespace pitrig::display::driver {

struct Configuration;

struct Panel {
  const ColorProfile* color_profile{};
};

struct FrameStrip {
  int x;
  int y;
  int width;
  int height;
  const void* pixels;
  bool last;
  void (*release)(void* context);
  void* context;
};

struct Driver {
  const char* name;
  void* context{};
  Configuration (*initialize)(void* context, std::uint8_t panel, bool turned);
  void (*release)(void* context);
  void (*on_display_ready)(void* context);
  int backlight_pin{-1};
  std::span<const Panel> panels{};
  void (*present)(void* context, const FrameStrip& strip){};
};

[[nodiscard]] constexpr std::uint8_t panel_count(const Driver& driver) {
  return driver.panels.empty() ? 1 : static_cast<std::uint8_t>(driver.panels.size());
}

[[nodiscard]] constexpr const ColorProfile* color_profile(const Driver& driver,
                                                          const std::uint8_t panel) {
  return panel < driver.panels.size() ? driver.panels[panel].color_profile : nullptr;
}

}
