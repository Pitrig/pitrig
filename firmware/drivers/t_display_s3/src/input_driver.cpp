#include <array>
#include <cstddef>
#include <cstdint>

#include "driver/gpio.h"
#include "t_display_s3_input_driver.hpp"

namespace pitrig::input::drivers::t_display_s3 {
namespace {

constexpr std::array<gpio_num_t, 2> kKeysTopDown{GPIO_NUM_0, GPIO_NUM_14};

bool start_keys(void*) {
  std::uint64_t pins{};
  for (const gpio_num_t pin : kKeysTopDown) {
    pins |= 1ULL << pin;
  }
  const gpio_config_t config = {
      .pin_bit_mask = pins,
      .mode = GPIO_MODE_INPUT,
      .pull_up_en = GPIO_PULLUP_ENABLE,
      .pull_down_en = GPIO_PULLDOWN_DISABLE,
      .intr_type = GPIO_INTR_DISABLE,
  };
  return gpio_config(&config) == ESP_OK;
}

std::uint32_t read_keys(void*, const bool turned) {
  std::uint32_t held{};
  for (std::size_t index = 0; index < kKeysTopDown.size(); ++index) {
    if (gpio_get_level(kKeysTopDown[index]) == 0) {
      held |= 1U << (turned ? kKeysTopDown.size() - 1U - index : index);
    }
  }
  return held;
}

constexpr driver::Driver kDriver = {
    .name = "t_display_s3_keys",
    .initialize = nullptr,
    .keys =
        {
            .count = static_cast<std::uint8_t>(kKeysTopDown.size()),
            .start = start_keys,
            .read = read_keys,
        },
};

}

const driver::Driver& get() { return kDriver; }

}
