#include <cstddef>
#include <cstdint>
#include <fstream>
#include <iostream>
#include <iterator>
#include <memory>
#include <sstream>
#include <string>
#include <utility>
#include <vector>

#include "configuration_json.hpp"

namespace {

namespace configuration = pitrig::configuration;

std::vector<std::uint8_t> file_bytes(const std::string& path) {
  std::ifstream file(path, std::ios::binary);
  return {std::istreambuf_iterator<char>(file), std::istreambuf_iterator<char>()};
}

bool read_pins(const std::string& list, configuration::LedValidationProfile& led) {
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

bool read_board(std::istringstream& line, configuration::ValidationContext& profile) {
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
  profile.native_usb_cdc_supported = usb != 0;
  profile.key_count = static_cast<std::uint8_t>(keys);
  return !line.fail() && configuration::board_id_from_name(board, profile.board) &&
         read_pins(pins, profile.led) &&
         configuration::telemetry_transport_id_from_name(transport, profile.default_transport);
}

std::string outcome(const configuration::ValidationFailure& failure) {
  if (failure.ok()) {
    return "ok";
  }
  std::ostringstream text;
  text << configuration::validation_error_name(failure.error) << " screen=" << failure.screen_index
       << " widget=" << failure.widget_index << " path=" << failure.path.data();
  return text.str();
}

}

int main(int argc, char** argv) {
  if (argc != 2) {
    std::cerr << "usage: read_configuration <cases>\n";
    return 2;
  }
  std::cout << "schema " << configuration::kConfigurationSchemaVersion << '\n';
  std::ifstream cases(argv[1]);
  configuration::ValidationContext profile{};
  auto active = std::make_unique<configuration::ApplicationConfiguration>();
  auto scratch = std::make_unique<configuration::ApplicationConfiguration>();
  auto validation = std::make_unique<configuration::ValidationScratch>();
  std::string text;
  while (std::getline(cases, text)) {
    std::istringstream line(text);
    std::string kind;
    line >> kind;
    if (kind.empty()) {
      continue;
    }
    if (kind == "board") {
      profile = {};
      active = std::make_unique<configuration::ApplicationConfiguration>();
      if (!read_board(line, profile)) {
        std::cerr << "unreadable board: " << text << '\n';
        return 2;
      }
      continue;
    }
    std::string name;
    std::string path;
    unsigned schema{};
    line >> name >> schema >> std::ws;
    std::getline(line, path);
    configuration::ConfigurationDocument document{};
    if (kind != "document" || line.fail() ||
        !configuration::configuration_document_from_name(name, document)) {
      std::cerr << "unreadable case: " << text << '\n';
      return 2;
    }
    if (!configuration::is_supported_configuration_schema(static_cast<std::uint16_t>(schema))) {
      std::cout << "unsupported_schema schema=" << schema << '\n';
      continue;
    }
    const std::vector<std::uint8_t> payload = file_bytes(path);
    *scratch = *active;
    const configuration::ValidationFailure failure =
        configuration::parse_configuration_json(document, payload, profile, *scratch, *validation);
    if (failure.ok()) {
      std::swap(active, scratch);
    }
    std::cout << outcome(failure) << '\n';
  }
  return 0;
}
