#pragma once

#include <array>

#include "driver/gpio.h"

namespace pitrig::display::drivers::t_display_s3 {

inline constexpr int kHorizontalResolution = 320;
inline constexpr int kVerticalResolution = 170;
inline constexpr int kPixelClockHz = 20'000'000;

inline constexpr gpio_num_t kChipSelectPin = GPIO_NUM_6;
inline constexpr gpio_num_t kDataCommandPin = GPIO_NUM_7;
inline constexpr gpio_num_t kWriteClockPin = GPIO_NUM_8;
inline constexpr gpio_num_t kReadPin = GPIO_NUM_9;
inline constexpr std::array<gpio_num_t, 8> kDataPins = {
    GPIO_NUM_39, GPIO_NUM_40, GPIO_NUM_41, GPIO_NUM_42,
    GPIO_NUM_45, GPIO_NUM_46, GPIO_NUM_47, GPIO_NUM_48,
};

}
