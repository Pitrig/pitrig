#pragma once

#include <cstdint>

#include "lvgl.h"

namespace pitrig::dashboard::overlay_parts {

[[nodiscard]] lv_obj_t* add_box(lv_obj_t* parent, std::int32_t width, std::int32_t height,
                                std::uint32_t color);

}
