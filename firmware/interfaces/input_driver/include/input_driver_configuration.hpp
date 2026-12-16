#pragma once

#include "esp_lcd_touch.h"
#include "input_driver.hpp"

namespace pitrig::input::driver {

struct Configuration {
  esp_lcd_touch_handle_t touch;
};

}
