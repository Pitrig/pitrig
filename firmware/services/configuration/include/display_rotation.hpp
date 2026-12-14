#pragma once

#include <cstdint>
#include <optional>

#include "configuration_storage.hpp"

namespace pitrig::configuration {

enum class DisplayRotation : std::uint8_t {
  upright = 0,
  turned = 2,
};

[[nodiscard]] constexpr unsigned rotation_degrees(const DisplayRotation rotation) {
  return static_cast<unsigned>(rotation) * 90U;
}

namespace display_rotation {

[[nodiscard]] std::optional<DisplayRotation> stored(IConfigurationStorage& storage);
[[nodiscard]] bool store(IConfigurationStorage& storage, DisplayRotation rotation);

}

}
