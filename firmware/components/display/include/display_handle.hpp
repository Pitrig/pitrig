#pragma once

#include <cstdint>

#include "display_driver.hpp"

namespace pitrig::display {

class Handle {
 public:
  constexpr Handle() = default;
  constexpr explicit Handle(void* const lvgl_display) : lvgl_display_{lvgl_display} {}

  [[nodiscard]] constexpr bool valid() const { return lvgl_display_ != nullptr; }
  [[nodiscard]] constexpr void* lvgl_display() const { return lvgl_display_; }

 private:
  void* lvgl_display_{};
};

[[nodiscard]] Handle initialize(const driver::Driver& driver, std::uint8_t panel, bool turned,
                                std::uint8_t backlight_percent);

}
