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

#include "board_line.hpp"
#include "configuration_json.hpp"

namespace {

namespace configuration = pitrig::configuration;

std::vector<std::uint8_t> file_bytes(const std::string& path) {
  std::ifstream file(path, std::ios::binary);
  return {std::istreambuf_iterator<char>(file), std::istreambuf_iterator<char>()};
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
      if (!pitrig::host::read_board(line, profile)) {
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
