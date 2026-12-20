#pragma once

#include <cstdint>
#include <sstream>
#include <string>

#include "configuration_json.hpp"

namespace pitrig::host {

inline constexpr std::uint8_t kConfiguratorUartPortCount = 3;

[[nodiscard]] inline bool read_pins(const std::string& list,
                                    configuration::LedValidationProfile& led) {
  if (list == "-") {
    return true;
  }
  std::istringstream pins(list);
  std::string pin;
  while (std::getline(pins, pin, ',')) {
    if (led.pin_count >= led.pins.size()) {
      return false;
    }
    led.pins[led.pin_count++] = static_cast<std::int8_t>(std::stoi(pin));
  }
  return true;
}

[[nodiscard]] inline bool read_board(std::istringstream& line,
                                     configuration::ValidationContext& profile) {
  std::string board;
  std::string pins;
  std::string transport;
  int width{};
  int height{};
  int panels{};
  int uart{};
  int usb{};
  int keys{};
  line >> board >> width >> height >> panels >> pins >> profile.uart_tx_pin >>
      profile.uart_rx_pin >> uart >> usb >> transport >> keys;
  profile.display.width = width;
  profile.display.height = height;
  profile.display.panel_count = static_cast<std::uint8_t>(panels);
  profile.uart_supported = uart != 0;
  profile.uart_port_count = profile.uart_supported ? kConfiguratorUartPortCount : 0;
  profile.native_usb_cdc_supported = usb != 0;
  profile.key_count = static_cast<std::uint8_t>(keys);
  return !line.fail() && configuration::board_id_from_name(board, profile.board) &&
         read_pins(pins, profile.led) &&
         configuration::telemetry_transport_id_from_name(transport, profile.default_transport);
}

}
