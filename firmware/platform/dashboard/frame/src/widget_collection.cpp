#include "widget_collection.hpp"

#include "esp_lvgl_port.h"

namespace pitrig::dashboard::frame {

bool lock_lvgl() { return lvgl_port_lock(0); }

void unlock_lvgl() { lvgl_port_unlock(); }

namespace {

bool on_shown_layer(const lv_obj_t* object, const lv_obj_t* const top) {
  while (object != nullptr) {
    const lv_obj_t* const parent = lv_obj_get_parent(object);
    if (parent == top) {
      return !lv_obj_has_flag(object, LV_OBJ_FLAG_HIDDEN);
    }
    object = parent;
  }
  return false;
}

}

bool on_shown_screen(const lv_obj_t* const object) {
  if (object == nullptr) {
    return false;
  }
  lv_obj_t* const screen = lv_obj_get_screen(object);
  lv_display_t* const display = lv_obj_get_display(object);
  if (screen == nullptr || display == nullptr) {
    return false;
  }
  lv_obj_t* const top = lv_display_get_layer_top(display);
  if (screen == top) {
    return on_shown_layer(object, top);
  }
  return screen == lv_display_get_screen_active(display) ||
         screen == lv_display_get_screen_prev(display);
}

}
