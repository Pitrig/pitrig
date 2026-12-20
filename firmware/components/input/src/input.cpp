#include "input.hpp"

#include <cstdint>

#include "display.hpp"
#include "esp_lvgl_port.h"
#include "input_driver_configuration.hpp"
#include "lvgl.h"

namespace {

constexpr std::uint8_t kGestureMinimumVelocityPx = 1;

constexpr std::uint8_t kGestureMinimumDistancePx = 20;

void turn(esp_lcd_touch_handle_t touch) {
  bool mirror_x{};
  bool mirror_y{};
  if (esp_lcd_touch_get_mirror_x(touch, &mirror_x) == ESP_OK) {
    (void)esp_lcd_touch_set_mirror_x(touch, !mirror_x);
  }
  if (esp_lcd_touch_get_mirror_y(touch, &mirror_y) == ESP_OK) {
    (void)esp_lcd_touch_set_mirror_y(touch, !mirror_y);
  }
}

}

namespace pitrig::input {

bool initialize(const driver::Driver& selected_driver, const display::Handle screen,
                const bool turned) {
  if (selected_driver.initialize == nullptr) {
    return false;
  }
  const driver::Configuration hardware = selected_driver.initialize(selected_driver.context);
  if (hardware.touch == nullptr) {
    return false;
  }
  if (turned) {
    turn(hardware.touch);
  }

  lvgl_port_touch_cfg_t touch_configuration = {};
  touch_configuration.disp = display::lvgl_display(screen);
  touch_configuration.handle = hardware.touch;

  lv_indev_t* const pointer = lvgl_port_add_touch(&touch_configuration);
  if (pointer != nullptr && lvgl_port_lock(0)) {
    lv_indev_set_gesture_min_velocity(pointer, kGestureMinimumVelocityPx);
    lv_indev_set_gesture_min_distance(pointer, kGestureMinimumDistancePx);
    lvgl_port_unlock();
  }
  return pointer != nullptr;
}

}
