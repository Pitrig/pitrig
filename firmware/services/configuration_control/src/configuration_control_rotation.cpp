#include <array>
#include <cstdio>
#include <optional>
#include <string_view>

#include "configuration_control.hpp"
#include "control_protocol_generated.hpp"

namespace pitrig::configuration {
namespace {

[[nodiscard]] std::optional<DisplayRotation> parse_rotation(
    const std::span<const std::uint8_t> value) {
  const std::string_view text(reinterpret_cast<const char*>(value.data()), value.size());
  if (text == "0") {
    return DisplayRotation::upright;
  }
  if (text == "180") {
    return DisplayRotation::turned;
  }
  return std::nullopt;
}

}

void ConfigurationControl::handle_rotation(const std::span<const std::uint8_t> argument) {
  if (!service_->has_display()) {
    (void)send_text(PITRIG_CONTROL_PREFIX "ERR:unsupported\n");
    return;
  }
  const bool writing = !argument.empty();
  std::optional<DisplayRotation> rotation{};
  if (writing) {
    rotation = argument.front() == ':' ? parse_rotation(argument.subspan(1)) : std::nullopt;
    if (!rotation.has_value()) {
      (void)send_text(PITRIG_CONTROL_PREFIX "ERR:unknown_rotation\n");
      return;
    }
    if (!service_->choose_rotation(*rotation)) {
      (void)send_text(PITRIG_CONTROL_PREFIX "ERR:storage\n");
      return;
    }
  } else {
    rotation = service_->rotation();
    if (!rotation.has_value()) {
      (void)send_text(PITRIG_CONTROL_PREFIX "ERR:storage\n");
      return;
    }
  }
  std::array<char, 48> line{};
  const int length = std::snprintf(line.data(), line.size(),
                                   PITRIG_CONTROL_PREFIX "OK:ROTATION:%u%s\n",
                                   rotation_degrees(*rotation),
                                   writing ? ":reboot_required=1" : "");
  if (length <= 0 || static_cast<std::size_t>(length) >= line.size()) {
    (void)send_text(PITRIG_CONTROL_PREFIX "ERR:storage\n");
    return;
  }
  (void)send_text(line.data());
}

}
