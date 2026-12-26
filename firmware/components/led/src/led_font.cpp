#include "led_font.hpp"

#include <algorithm>

namespace pitrig::led {
namespace {

constexpr std::size_t kFirstLatinLetter = 0xC0;

[[nodiscard]] char upper(const char character) {
  return character >= 'a' && character <= 'z' ? static_cast<char>(character - 'a' + 'A')
                                              : character;
}

[[nodiscard]] std::size_t sequence_bytes(const char lead) {
  const auto byte = static_cast<std::uint8_t>(lead);
  return byte < 0xC0U ? 1 : byte < 0xE0U ? 2 : byte < 0xF0U ? 3 : 4;
}

[[nodiscard]] char latin_letter(const std::string_view sequence) {
  const std::size_t code = (static_cast<std::uint8_t>(sequence[0]) & 0x1FU) << 6U |
                           (static_cast<std::uint8_t>(sequence[1]) & 0x3FU);
  const std::size_t letter = code - kFirstLatinLetter;
  return letter < kLatinLetters.size() ? kLatinLetters[letter] : ' ';
}

}

char take_character(std::string_view& text) {
  const std::string_view sequence =
      text.substr(0, std::min(sequence_bytes(text.front()), text.size()));
  text.remove_prefix(sequence.size());
  if (sequence.size() == 1) {
    return upper(sequence.front());
  }
  return sequence.size() == 2 ? latin_letter(sequence) : ' ';
}

std::uint16_t glyph_row(const Font font, const char character, const std::uint8_t row) {
  const FaceData& face = face_of(font);
  if (character < face.first || character > face.last || row >= face.height) {
    return 0;
  }
  return face.rows[static_cast<std::size_t>(character - face.first) * face.height + row];
}

std::size_t text_width(const Font font, std::string_view text) {
  std::size_t characters = 0;
  while (!text.empty()) {
    (void)take_character(text);
    ++characters;
  }
  return characters == 0 ? 0 : characters * (font_width(font) + 1) - 1;
}

}
