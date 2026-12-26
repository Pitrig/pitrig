#pragma once

#include <cstdint>

#include "application_configuration.hpp"

namespace pitrig::rgb_leds {

struct ActiveProfile {
  configuration::LedProfilesConfiguration settings{};
  std::uint32_t told{};
  std::uint8_t number{1};

  void adopt(const configuration::LedProfilesConfiguration& changed) {
    if (settings == changed) {
      return;
    }
    settings = changed;
    told = 0;
    number = changed.fallback;
  }

  void follow(const std::uint32_t wanted, const std::uint32_t steps) {
    const std::uint32_t count = settings.profile_count;
    if (wanted != told && wanted >= 1 && wanted <= count) {
      number = static_cast<std::uint8_t>(wanted);
    }
    told = wanted;
    if (count > 0) {
      number = static_cast<std::uint8_t>((number - 1U + steps % count) % count + 1U);
    }
  }

  [[nodiscard]] bool shows(const configuration::LedGroup& group) const {
    return ((group.hidden_profiles >> (number - 1U)) & 1U) == 0;
  }
};

}
