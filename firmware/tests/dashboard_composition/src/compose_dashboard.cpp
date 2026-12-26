#include <cstdint>
#include <cstdlib>
#include <fstream>
#include <iostream>
#include <iterator>
#include <memory>
#include <sstream>
#include <string>
#include <vector>

#include "board.hpp"
#include "board_line.hpp"
#include "lvgl.h"

namespace {

namespace configuration = pitrig::configuration;
using pitrig::host::Board;
using pitrig::host::Bytes;

[[nodiscard]] Bytes file_bytes(const std::string& path) {
  std::ifstream file(path, std::ios::binary);
  return {std::istreambuf_iterator<char>(file), std::istreambuf_iterator<char>()};
}

[[nodiscard]] bool answer(const std::string& command, const std::string& failure) {
  std::cout << command << (failure.empty() ? " ok" : " failed " + failure) << std::endl;
  return failure.empty();
}

[[nodiscard]] bool read_document(std::istringstream& line, configuration::ConfigurationDocument& document,
                                 Bytes& payload) {
  std::string name;
  std::string path;
  line >> name >> std::ws;
  std::getline(line, path);
  payload = file_bytes(path);
  return !name.empty() && configuration::configuration_document_from_name(name, document);
}

[[nodiscard]] bool run(std::istream& cases, std::unique_ptr<Board>& board) {
  std::string text;
  while (std::getline(cases, text)) {
    std::istringstream line(text);
    std::string kind;
    line >> kind;
    if (kind.empty()) {
      continue;
    }
    if (kind == "board") {
      std::string name;
      std::istringstream(text.substr(text.find(' ') + 1)) >> name;
      configuration::ValidationContext profile{};
      std::istringstream fields(text.substr(text.find(' ') + 1));
      if (board != nullptr || !pitrig::host::read_board(fields, profile)) {
        std::cerr << "unreadable or repeated board: " << text << '\n';
        return false;
      }
      board = std::make_unique<Board>(profile, name);
      continue;
    }
    if (board == nullptr) {
      std::cerr << "no board before: " << text << '\n';
      return false;
    }
    if (kind == "fonts" || kind == "images") {
      std::string path;
      line >> std::ws;
      std::getline(line, path);
      const Bytes package = file_bytes(path);
      (kind == "fonts" ? board->font_storage : board->image_storage).hold(package);
    } else if (kind == "document" || kind == "apply" || kind == "rebuild") {
      configuration::ConfigurationDocument document{};
      Bytes payload;
      if (!read_document(line, document, payload)) {
        std::cerr << "unreadable document: " << text << '\n';
        return false;
      }
      const std::string name(configuration::configuration_document_name(document));
      const std::string failure = kind == "document" ? board->save(document, payload)
                                  : kind == "apply"  ? board->apply(document, payload)
                                                     : board->rebuild_in_screen_change(document, payload);
      if (!answer(kind + " " + name, failure)) {
        return false;
      }
    } else if (kind == "boot") {
      std::string expected;
      line >> std::ws;
      std::getline(line, expected);
      const std::string failure = board->boot();
      if (!answer(kind, failure == expected ? "" : failure + ", not " + expected)) {
        return false;
      }
    } else if (kind == "widgets") {
      std::uint32_t expected{};
      line >> expected;
      const std::uint32_t shown = board->widgets_on_screen();
      if (!answer(kind, shown == expected ? "" : std::to_string(shown) + " on the screen")) {
        return false;
      }
    } else if (kind == "telemetry") {
      std::string value;
      line >> std::ws;
      std::getline(line, value);
      board->feed({reinterpret_cast<const std::uint8_t*>(value.data()), value.size()});
    } else if (kind == "frames") {
      int count{};
      line >> count;
      board->frames(count);
    } else if (kind == "screen") {
      int screen{};
      std::string when;
      line >> screen >> when;
      const std::string shown = board->show(static_cast<std::uint8_t>(screen), when == "held");
      std::cout << "screen " << screen << ' ' << shown << std::endl;
      if (shown != "active=" + std::to_string(screen)) {
        return false;
      }
    } else {
      std::cerr << "unknown case: " << text << '\n';
      return false;
    }
  }
  return true;
}

}

int main(int argc, char** argv) {
  if (argc != 2) {
    std::cerr << "usage: compose_dashboard <cases>\n";
    return 2;
  }
  lv_init();
  lv_tick_set_cb(&pitrig::host::lvgl_milliseconds);
  std::ifstream cases(argv[1]);
  std::unique_ptr<Board> board;
  const bool read = run(cases, board);
  std::cout.flush();
  std::_Exit(read ? 0 : 2);
}
