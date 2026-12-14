#pragma once

#include <cstdint>

#include "esp_lcd_touch.h"

namespace pitrig::input::driver {

struct Configuration {
  esp_lcd_touch_handle_t touch;
};

struct Keys {
  std::uint8_t count{};
  bool (*start)(){};
  std::uint32_t (*read)(bool turned){};
};

struct Driver {
  const char* name;
  Configuration (*initialize)();
  Keys keys{};
};

}
