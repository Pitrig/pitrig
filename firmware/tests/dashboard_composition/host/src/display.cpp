#include "display.hpp"
#include "esp_lvgl_port.h"
#include "lvgl.h"

namespace pitrig::display {

bool set_backlight(std::uint8_t) { return true; }

bool refresh_and_wait(lv_display_t* const display, std::uint32_t) {
  if (!lvgl_port_lock(0)) {
    return false;
  }
  lv_refr_now(display);
  lvgl_port_unlock();
  return true;
}

bool rendering_in_progress() { return false; }

void restart_frame_mode_choice(lv_display_t*) {}

Composition composition(lv_display_t*) { return {}; }

}
