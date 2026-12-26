#include "led_matrix_paint.hpp"

#include <algorithm>
#include <array>
#include <cmath>

#include "led_font.hpp"
#include "number_transform.hpp"
#include "text_writer.hpp"
#include "value_conditions.hpp"

namespace pitrig::rgb_leds {
namespace {

[[nodiscard]] led::Font font_of(const configuration::LedEffect& effect) {
  switch (effect.lettering) {
    case configuration::LedLettering::capitals_3x5:
      return led::Font::capitals_3x5;
    case configuration::LedLettering::capitals_5x7:
      return led::Font::capitals_5x7;
    case configuration::LedLettering::digits:
      break;
  }
  switch (effect.font) {
    case configuration::LedFont::bold_4x6:
      return led::Font::bold_4x6;
    case configuration::LedFont::regular_6x8:
      return led::Font::regular_6x8;
    case configuration::LedFont::bold_6x8:
      return led::Font::bold_6x8;
    default:
      return led::Font::regular_4x6;
  }
}

struct Frames {
  std::size_t from{};
  std::size_t to{};
  std::uint8_t level{};
};

[[nodiscard]] Frames held(const std::size_t frame) { return {frame, frame, 0}; }

[[nodiscard]] std::uint64_t frame_time_us(const configuration::LedSpriteConfiguration& sprite,
                                          const std::size_t frame, const std::uint64_t speed_us) {
  const std::uint16_t own_ms = frame < sprite.frame_time_count ? sprite.frame_times[frame].ms : 0;
  return own_ms == 0 ? speed_us : static_cast<std::uint64_t>(own_ms) * 1000;
}

[[nodiscard]] Frames played(const configuration::LedSpriteConfiguration& sprite,
                            const configuration::LedEffect& effect,
                            const std::uint64_t elapsed_us) {
  const std::uint64_t speed_us = effect_period_us(effect);
  std::uint64_t round_us = 0;
  for (std::size_t frame = 0; frame < sprite.frame_count; ++frame) {
    round_us += frame_time_us(sprite, frame, speed_us);
  }
  std::uint64_t since_us = elapsed_us % round_us;
  std::size_t from = 0;
  std::uint64_t time_us = frame_time_us(sprite, from, speed_us);
  while (since_us >= time_us) {
    since_us -= time_us;
    time_us = frame_time_us(sprite, ++from, speed_us);
  }
  if (!effect.sprite_blend) {
    return held(from);
  }
  return {from, (from + 1U) % sprite.frame_count,
          static_cast<std::uint8_t>(since_us * 255U / time_us)};
}

[[nodiscard]] Frames frames_of(const configuration::LedSpriteConfiguration& sprite,
                               const configuration::LedEffect& effect,
                               const std::optional<double> value, const std::uint64_t elapsed_us) {
  const std::size_t last = sprite.frame_count - 1U;
  if (value.has_value() && effect.sprite_scaled) {
    const float fraction = conditions::range_fraction(*value, effect.range);
    return held(std::min<std::size_t>(static_cast<std::size_t>(fraction * sprite.frame_count), last));
  }
  if (value.has_value()) {
    const double rounded = std::round(*value);
    return held(rounded <= 0 ? 0 : static_cast<std::size_t>(std::min<double>(rounded, last)));
  }
  if (effect.sprite_loop && sprite.frame_count > 1) {
    return played(sprite, effect, elapsed_us);
  }
  return held(std::min<std::size_t>(effect.sprite_frame, last));
}

class Inks final {
 public:
  Inks(const configuration::LedSpriteConfiguration& sprite, const std::optional<led::Color> tint,
       const Frames& frames, const std::size_t frame_size)
      : pixels_(configuration::text_view(sprite.pixels)),
        from_(frames.from * frame_size),
        to_(frames.to * frame_size),
        size_(frame_size),
        level_(frames.level),
        count_(sprite.palette_count) {
    for (std::uint8_t index = 0; index < count_; ++index) {
      const std::uint32_t rgb = sprite.palette[index].color;
      palette_[index] = tint.has_value() && rgb != 0 ? *tint : led::Color::from_rgb(rgb);
    }
  }

  [[nodiscard]] bool fits() const {
    return from_ + size_ <= pixels_.size() && to_ + size_ <= pixels_.size();
  }

  [[nodiscard]] std::optional<led::Color> at(const std::size_t pixel) const {
    const int start = ink(from_ + pixel);
    const int end = ink(to_ + pixel);
    if (start >= 0 && end >= 0) {
      return palette_[start].mixed(palette_[end], level_);
    }
    const int shown = level_ < 128U ? start : end;
    if (shown < 0) {
      return std::nullopt;
    }
    return palette_[shown];
  }

 private:
  [[nodiscard]] int ink(const std::size_t digit) const {
    const int index = configuration::led_palette_digit(pixels_[digit]);
    return index >= 0 && index < count_ ? index : -1;
  }

  std::string_view pixels_;
  std::size_t from_;
  std::size_t to_;
  std::size_t size_;
  std::uint8_t level_;
  std::uint8_t count_;
  std::array<led::Color, configuration::kLedPaletteSize> palette_{};
};

}

void Panel::set(const int x, const int y, const led::Color color) const {
  if (output == nullptr || matrix == nullptr) {
    return;
  }
  if (x < 0 || y < 0 || x >= area.width || y >= area.height) {
    return;
  }
  if (!area.holds(static_cast<std::uint16_t>(x), static_cast<std::uint16_t>(y))) {
    return;
  }
  const std::size_t lamp = led::matrix_lamp(*matrix, area.x + x, area.y + y);
  if (lamp == led::kOffPanel) {
    return;
  }
  output->set(lamp, color);
}

Panel panel_of(led::Output& output, const led::Matrix& matrix, const Area& area) {
  return Panel{.output = &output, .matrix = &matrix, .area = area};
}

void paint_sprite(const Panel& panel, const configuration::LedSpriteConfiguration* const sprite,
                  const configuration::LedEffect& effect, const std::optional<double> value,
                  const std::optional<led::Color> tint, const std::uint64_t elapsed_us) {
  if (sprite == nullptr || sprite->width == 0 || sprite->height == 0) {
    return;
  }
  const std::size_t area = static_cast<std::size_t>(sprite->width) * sprite->height;
  const Inks inks{*sprite, tint, frames_of(*sprite, effect, value, elapsed_us), area};
  if (!inks.fits()) {
    return;
  }
  const int origin_x = (panel.area.width - sprite->width) / 2;
  const int origin_y = (panel.area.height - sprite->height) / 2;
  for (std::uint8_t y = 0; y < sprite->height; ++y) {
    for (std::uint8_t x = 0; x < sprite->width; ++x) {
      const std::optional<led::Color> color = inks.at(static_cast<std::size_t>(y) * sprite->width + x);
      if (color.has_value()) {
        panel.set(origin_x + x, origin_y + y, *color);
      }
    }
  }
}

void paint_rainbow(const Panel& panel, const configuration::LedEffect& effect,
                   const std::uint64_t elapsed_us) {
  const std::uint64_t period = effect_period_us(effect);
  const float phase = static_cast<float>(elapsed_us % period) / static_cast<float>(period);
  const int diagonals = panel.area.width + panel.area.height - 1;
  for (int y = 0; y < panel.area.height; ++y) {
    for (int x = 0; x < panel.area.width; ++x) {
      int rank = effect.mirrored ? std::abs(2 * (x + y) - (diagonals - 1)) : x + y;
      if (effect.inverted) {
        rank = diagonals - 1 - rank;
      }
      panel.set(x, y, wheel(phase - static_cast<float>(rank) / static_cast<float>(diagonals)));
    }
  }
}

void paint_strip_sprite(const Surface& surface,
                        const configuration::LedSpriteConfiguration* const sprite,
                        const configuration::LedEffect& effect, const std::optional<double> value,
                        const std::optional<led::Color> tint, const std::uint64_t elapsed_us) {
  if (sprite == nullptr || sprite->width == 0 || sprite->height == 0) {
    return;
  }
  const Inks inks{*sprite, tint, frames_of(*sprite, effect, value, elapsed_us), sprite->width};
  if (!inks.fits()) {
    return;
  }
  const std::size_t shown = std::min<std::size_t>(sprite->width, surface.size());
  for (std::size_t lamp = 0; lamp < shown; ++lamp) {
    const std::optional<led::Color> color = inks.at(lamp);
    if (color.has_value()) {
      surface.set(lamp, *color);
    }
  }
}

void paint_text(const Panel& panel, const configuration::LedEffect& effect,
                std::string_view text, const led::Color color, const std::uint64_t elapsed_us) {
  if (text.empty()) {
    return;
  }
  const led::Font font = font_of(effect);
  const int advance = led::font_width(font) + 1;
  const auto width = static_cast<int>(led::text_width(font, text));
  const int panel_width = panel.area.width;
  const int panel_height = panel.area.height;
  const int top = (panel_height - led::font_height(font)) / 2;

  int left = (panel_width - width) / 2;
  if (width > panel_width) {
    const auto span = static_cast<std::uint64_t>(width + panel_width);
    const auto travelled = static_cast<int>((elapsed_us / effect_period_us(effect)) % span);
    left = panel_width - travelled;
  }

  for (int glyph_left = left; !text.empty() && glyph_left < panel_width; glyph_left += advance) {
    const char character = led::take_character(text);
    if (glyph_left + led::font_width(font) <= 0) {
      continue;
    }
    for (std::uint8_t row = 0; row < led::font_height(font); ++row) {
      const std::uint16_t bits = led::glyph_row(font, character, row);
      for (std::uint8_t column = 0; column < led::font_width(font); ++column) {
        if ((bits & (1U << (led::font_width(font) - 1 - column))) != 0) {
          panel.set(glyph_left + column, top + row, color);
        }
      }
    }
  }
}

std::string_view effect_text(const configuration::LedEffect& effect,
                             const configuration::FieldLabelSet* const labels,
                             const telemetry::TelemetryRead& read, const std::span<char> scratch) {
  const std::string_view prefix = configuration::text_view(effect.text);
  if (!read.handle.valid() || !read.available) {
    return prefix;
  }
  std::array<char, 24> rendered{};
  std::string_view tail;
  std::int64_t code{};
  const configuration::FieldLabel* const label =
      labels != nullptr && telemetry::integer_code(read, code)
          ? configuration::label_for(*labels, code)
          : nullptr;
  if (label != nullptr) {
    tail = configuration::text_view(label->text);
  } else if (read.handle.type == telemetry::ValueType::text) {
    tail = configuration::text_view(read.value.source_text);
  } else {
    const transformers::number_transform::Config plain{};
    const bool ok =
        read.handle.type == telemetry::ValueType::int32
            ? transformers::number_transform::apply(plain, read.value.typed.int32_value, rendered)
        : read.handle.type == telemetry::ValueType::float32
            ? transformers::number_transform::apply(plain, read.value.typed.float32_value, rendered)
        : read.handle.type == telemetry::ValueType::boolean
            ? transformers::number_transform::apply(
                  plain, static_cast<std::int32_t>(read.value.typed.boolean_value), rendered)
            : transformers::number_transform::apply(plain, read.value.typed.uint32_value, rendered);
    if (!ok) {
      return prefix;
    }
    tail = configuration::text_view(rendered);
  }
  transformers::TextWriter writer{scratch};
  if (!writer.append(prefix) || !writer.append(tail)) {
    return prefix;
  }
  return std::string_view{scratch.data()};
}

}
