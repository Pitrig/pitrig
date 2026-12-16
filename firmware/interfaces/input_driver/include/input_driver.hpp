#pragma once

#include <cstdint>

namespace pitrig::input::driver {

struct Configuration;

struct Keys {
  std::uint8_t count{};
  bool (*start)(void* context){};
  std::uint32_t (*read)(void* context, bool turned){};
};

struct Driver {
  const char* name;
  void* context{};
  Configuration (*initialize)(void* context);
  Keys keys{};
};

}
