#pragma once

#include <cstdint>

#include "lvgl.h"

namespace pitrig::dashboard::update_notice {

struct Line {
  std::int32_t size_px{};
  std::int32_t baseline{};
  std::int32_t spacing{};
};

struct Layout {
  std::int32_t width{};
  std::int32_t height{};
  std::int32_t corner{};
  std::int32_t border{};
  const lv_image_dsc_t* logo{};
  std::int32_t logo_corner{};
  std::int32_t logo_x{};
  std::int32_t logo_y{};
  std::int32_t text_x{};
  std::int32_t divider_y{};
  Line title{};
  Line offered{};
  Line installed{};
  Line action{};
};

[[nodiscard]] const Layout* layout_for(const lv_display_t* display);

}
