#pragma once

#include <cstdint>

#include "lvgl.h"

namespace pitrig::dashboard::boot_splash {

[[nodiscard]] constexpr lv_image_dsc_t logo_image(const std::uint8_t* const data,
                                                  const std::uint16_t side) {
  return {
      .header =
          {
              .magic = LV_IMAGE_HEADER_MAGIC,
              .cf = LV_COLOR_FORMAT_RGB565,
              .flags = 0,
              .w = side,
              .h = side,
              .stride = static_cast<std::uint16_t>(side * sizeof(std::uint16_t)),
              .reserved_2 = 0,
          },
      .data_size = static_cast<std::uint32_t>(side * side * sizeof(std::uint16_t)),
      .data = data,
      .reserved = nullptr,
      .reserved_2 = nullptr,
  };
}

}
