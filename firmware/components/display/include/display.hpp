#pragma once

#include <cstdint>

#include "display_handle.hpp"

struct _lv_display_t;
using lv_display_t = _lv_display_t;

namespace pitrig::display {

struct Composition {
  bool whole_rows{};
  bool tear_free{};
  bool burst_scheduled{};
};

[[nodiscard]] inline lv_display_t* lvgl_display(const Handle handle) {
  return static_cast<lv_display_t*>(handle.lvgl_display());
}

bool set_backlight(std::uint8_t percent);

[[nodiscard]] bool refresh_and_wait(lv_display_t* display, std::uint32_t timeout_ms);

[[nodiscard]] bool rendering_in_progress();

void restart_frame_mode_choice(lv_display_t* display);

[[nodiscard]] Composition composition(lv_display_t* display);

}
