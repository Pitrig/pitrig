#include "overlay_parts.hpp"

namespace pitrig::dashboard::overlay_parts {

lv_obj_t* add_box(lv_obj_t* const parent, const std::int32_t width, const std::int32_t height,
                  const std::uint32_t color) {
  lv_obj_t* const box = lv_obj_create(parent);
  if (box == nullptr) {
    return nullptr;
  }
  lv_obj_remove_style_all(box);
  lv_obj_set_size(box, width, height);
  lv_obj_set_style_bg_color(box, lv_color_hex(color), LV_PART_MAIN);
  lv_obj_set_style_bg_opa(box, LV_OPA_COVER, LV_PART_MAIN);
  lv_obj_set_clickable(box, false);
  lv_obj_set_scrollable(box, false);
  return box;
}

}
