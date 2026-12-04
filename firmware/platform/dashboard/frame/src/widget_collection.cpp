#include "widget_collection.hpp"

#include <cstdint>

#include "esp_lvgl_port.h"

namespace pitrig::dashboard::frame {

bool lock_lvgl() { return lvgl_port_lock(0); }

void unlock_lvgl() { lvgl_port_unlock(); }

namespace {

constexpr std::uint32_t kPageFlag = 0;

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

void mark_page(lv_obj_t* const page) { lv_obj_set_user_flag(page, kPageFlag, true); }

bool in_view(const lv_obj_t* const object) {
  if (object == nullptr) {
    return false;
  }
  const lv_obj_t* screen = object;
  for (lv_obj_t* parent = lv_obj_get_parent(object); parent != nullptr;
       parent = lv_obj_get_parent(parent)) {
    if (lv_obj_is_hidden(parent) && lv_obj_get_user_flag(parent, kPageFlag)) {
      return false;
    }
    screen = parent;
  }
  lv_display_t* const display = lv_obj_get_display(screen);
  if (display == nullptr) {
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
