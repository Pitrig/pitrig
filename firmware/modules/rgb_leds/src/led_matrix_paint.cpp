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

[[nodiscard]] led::Font font_of(const configuration::LedFont font) {
  switch (font) {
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

[[nodiscard]] std::size_t frame_of(const configuration::LedSpriteConfiguration& sprite,
                                   const configuration::LedEffect& effect,
                                   const std::optional<double> value, const std::uint64_t elapsed_us) {
  const std::size_t last = sprite.frame_count - 1U;
  if (value.has_value() && effect.sprite_scaled) {
    const float fraction = conditions::range_fraction(*value, effect.range);
    return std::min<std::size_t>(static_cast<std::size_t>(fraction * sprite.frame_count), last);
  }
  if (value.has_value()) {
    const double rounded = std::round(*value);
    return rounded <= 0 ? 0 : static_cast<std::size_t>(std::min<double>(rounded, last));
  }
  if (effect.sprite_loop && sprite.frame_count > 1) {
    return static_cast<std::size_t>((elapsed_us / effect_period_us(effect)) % sprite.frame_count);
  }
  return std::min<std::size_t>(effect.sprite_frame, last);
}

[[nodiscard]] std::array<led::Color, configuration::kLedPaletteSize> palette_of(
    const configuration::LedSpriteConfiguration& sprite, const std::optional<led::Color> tint) {
  std::array<led::Color, configuration::kLedPaletteSize> palette{};
  for (std::uint8_t index = 0; index < sprite.palette_count; ++index) {
    const std::uint32_t rgb = sprite.palette[index].color;
    palette[index] = tint.has_value() && rgb != 0 ? *tint : led::Color::from_rgb(rgb);
  }
  return palette;
}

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
  const std::string_view pixels = configuration::text_view(sprite->pixels);
  const std::size_t base = frame_of(*sprite, effect, value, elapsed_us) * area;
  if (base + area > pixels.size()) {
    return;
  }
  const std::array<led::Color, configuration::kLedPaletteSize> palette = palette_of(*sprite, tint);
  const int origin_x = (panel.area.width - sprite->width) / 2;
  const int origin_y = (panel.area.height - sprite->height) / 2;
  for (std::uint8_t y = 0; y < sprite->height; ++y) {
    for (std::uint8_t x = 0; x < sprite->width; ++x) {
      const int index = configuration::led_palette_digit(pixels[base + y * sprite->width + x]);
      if (index < 0 || index >= sprite->palette_count) {
        continue;
      }
      panel.set(origin_x + x, origin_y + y, palette[index]);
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
  const std::string_view pixels = configuration::text_view(sprite->pixels);
  const std::size_t base = frame_of(*sprite, effect, value, elapsed_us) * sprite->width;
  if (base + sprite->width > pixels.size()) {
    return;
  }
  const std::array<led::Color, configuration::kLedPaletteSize> palette = palette_of(*sprite, tint);
  const std::size_t shown = std::min<std::size_t>(sprite->width, surface.size());
  for (std::size_t lamp = 0; lamp < shown; ++lamp) {
    const int index = configuration::led_palette_digit(pixels[base + lamp]);
    if (index >= 0 && index < sprite->palette_count) {
      surface.set(lamp, palette[index]);
    }
  }
}

void paint_text(const Panel& panel, const configuration::LedEffect& effect,
                const std::string_view text, const led::Color color,
                const std::uint64_t elapsed_us) {
  if (text.empty()) {
    return;
  }
  const led::Font font = font_of(effect.font);
  const int advance = led::font_width(font) + 1;
  const auto width = static_cast<int>(led::text_width(font, text.size()));
  const int panel_width = panel.area.width;
  const int panel_height = panel.area.height;
  const int top = (panel_height - led::font_height(font)) / 2;

  int left = (panel_width - width) / 2;
  if (width > panel_width) {
    const auto span = static_cast<std::uint64_t>(width + panel_width);
    const auto travelled = static_cast<int>((elapsed_us / effect_period_us(effect)) % span);
    left = panel_width - travelled;
  }

  for (std::size_t index = 0; index < text.size(); ++index) {
    const int glyph_left = left + static_cast<int>(index) * advance;
    if (glyph_left >= panel_width || glyph_left + led::font_width(font) <= 0) {
      continue;
    }
    for (std::uint8_t row = 0; row < led::font_height(font); ++row) {
      const std::uint16_t bits = led::glyph_row(font, text[index], row);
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
