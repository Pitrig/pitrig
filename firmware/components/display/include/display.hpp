#pragma once

#include <cstdint>

#include "display_driver.hpp"

struct _lv_display_t;
using lv_display_t = _lv_display_t;

namespace pitrig::display {

struct Composition {
  bool whole_rows{};
  bool tear_free{};
  bool burst_scheduled{};
};

[[nodiscard]] lv_display_t* initialize(const driver::Driver& driver, std::uint8_t panel,
                                       bool turned, std::uint8_t backlight_percent);

bool set_backlight(std::uint8_t percent);

[[nodiscard]] bool refresh_and_wait(lv_display_t* display, std::uint32_t timeout_ms);

[[nodiscard]] bool rendering_in_progress();

void restart_frame_mode_choice(lv_display_t* display);

[[nodiscard]] Composition composition(lv_display_t* display);

}
