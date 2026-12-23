#include "update_notice.hpp"

#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <cstring>

#include "esp_lvgl_port.h"
#include "notice_layout.hpp"
#include "overlay_parts.hpp"

namespace pitrig::dashboard::update_notice {
namespace {

constexpr std::uint32_t kShownMs = 15'000;
constexpr std::size_t kGlyphCacheEntries = 32;
constexpr std::int32_t kGlowSegmentPx = 4;
constexpr std::uint32_t kBackdrop = 0x000000;
constexpr std::uint32_t kCard = 0x101018;
constexpr std::uint32_t kDivider = 0x322C45;
constexpr std::uint32_t kInk = 0xF2EFF8;
constexpr std::uint32_t kMuted = 0x9A93AD;
constexpr std::uint32_t kBright = 0xC27BFF;

extern const std::uint8_t kFace[] asm("_binary_oxanium_bold_ttf_start");
extern const std::uint8_t kUnalignedFaceLength[] asm("oxanium_bold_ttf_length");

struct Text {
  const char* text{};
  Line line{};
  std::uint32_t color{};
  std::int32_t x{};
  std::int32_t width{};
  lv_text_align_t align{LV_TEXT_ALIGN_LEFT};
};

[[nodiscard]] lv_font_t* create_font(const std::int32_t size_px) {
  std::uint32_t length{};
  std::memcpy(&length, kUnalignedFaceLength, sizeof(length));
  return lv_tiny_ttf_create_data_ex(kFace, length, size_px, LV_FONT_KERNING_NONE,
                                    kGlyphCacheEntries);
}

[[nodiscard]] bool add_text(lv_obj_t* const card, const lv_font_t& font, const Text& text) {
  lv_obj_t* const label = lv_label_create(card);
  if (label == nullptr) {
    return false;
  }
  lv_label_set_long_mode(label, LV_LABEL_LONG_MODE_DOTS);
  lv_label_set_text(label, text.text);
  lv_obj_set_style_text_font(label, &font, LV_PART_MAIN);
  lv_obj_set_style_text_color(label, lv_color_hex(text.color), LV_PART_MAIN);
  lv_obj_set_style_text_letter_space(label, text.line.spacing, LV_PART_MAIN);
  lv_obj_set_style_text_align(label, text.align, LV_PART_MAIN);
  lv_obj_set_pos(label, text.x, text.line.baseline - (font.line_height - font.base_line));
  lv_obj_set_size(label, text.width, font.line_height);
  return true;
}

[[nodiscard]] bool add_logo(lv_obj_t* const card, const Layout& layout) {
  lv_obj_t* const logo = lv_image_create(card);
  if (logo == nullptr) {
    return false;
  }
  lv_image_set_src(logo, layout.logo);
  lv_obj_set_style_radius(logo, layout.logo_corner, LV_PART_MAIN);
  lv_obj_set_pos(logo, layout.logo_x, layout.logo_y);
  return true;
}

[[nodiscard]] bool add_divider(lv_obj_t* const card, const Layout& layout) {
  lv_obj_t* const divider =
      overlay_parts::add_box(card, layout.width - 2 * layout.logo_x, 1, kDivider);
  if (divider == nullptr) {
    return false;
  }
  lv_obj_set_pos(divider, layout.logo_x, layout.divider_y);
  return true;
}

}

bool Notice::show(lv_display_t* const display, lv_obj_t* const layer,
                  const std::string_view offered, const std::string_view installed) {
  if (display == nullptr || layer == nullptr || !lvgl_port_lock(0)) {
    return false;
  }
  close();
  if (const Layout* const layout = layout_for(display); layout != nullptr) {
    lv_obj_t* const card = add_card(display, layer, *layout);
    if (card != nullptr && add_logo(card, *layout) && add_divider(card, *layout) &&
        add_texts(card, *layout, offered, installed)) {
      timer_ = lv_timer_create(on_timer, kShownMs, this);
    }
  }
  const bool shown = timer_ != nullptr;
  if (!shown) {
    close();
  }
  lvgl_port_unlock();
  return shown;
}

lv_obj_t* Notice::add_card(lv_display_t* const display, lv_obj_t* const layer,
                           const Layout& layout) {
  root_ = overlay_parts::add_box(layer, layout.width, layout.height, kBackdrop);
  if (root_ == nullptr) {
    return nullptr;
  }
  lv_obj_center(root_);
  if (layout.width < lv_display_get_horizontal_resolution(display)) {
    lv_obj_set_style_bg_opa(root_, LV_OPA_TRANSP, LV_PART_MAIN);
  }
  lv_obj_t* const card = overlay_parts::add_box(root_, layout.width, layout.height, kCard);
  if (card == nullptr) {
    return nullptr;
  }
  lv_obj_set_style_radius(card, layout.corner, LV_PART_MAIN);
  lv_obj_set_clickable(card, true);
  lv_obj_add_event_cb(card, on_tap, LV_EVENT_CLICKED, this);
  glow_.attach({.container = card,
                .x = 0,
                .y = 0,
                .width = layout.width,
                .height = layout.height,
                .thickness = layout.border,
                .segment = kGlowSegmentPx,
                .corner = layout.corner});
  return card;
}

bool Notice::add_texts(lv_obj_t* const card, const Layout& layout, const std::string_view offered,
                       const std::string_view installed) {
  std::array<char, 16> version{};
  std::array<char, 44> current{};
  (void)std::snprintf(version.data(), version.size(), "%.*s", static_cast<int>(offered.size()),
                      offered.data());
  (void)std::snprintf(current.data(), current.size(), "Installed %.*s",
                      static_cast<int>(installed.size()), installed.data());
  const std::int32_t beside_logo = layout.width - layout.text_x - layout.border;
  const std::array<Text, kTextCount> texts{{
      {.text = "NEW FIRMWARE",
       .line = layout.title,
       .color = kBright,
       .x = layout.text_x,
       .width = beside_logo},
      {.text = version.data(),
       .line = layout.offered,
       .color = kInk,
       .x = layout.text_x,
       .width = beside_logo},
      {.text = current.data(),
       .line = layout.installed,
       .color = kMuted,
       .x = layout.text_x,
       .width = beside_logo},
      {.text = "Update it on your PC",
       .line = layout.action,
       .color = kInk,
       .x = layout.border,
       .width = layout.width - 2 * layout.border,
       .align = LV_TEXT_ALIGN_CENTER},
  }};
  for (std::size_t index = 0; index < texts.size(); ++index) {
    fonts_[index] = create_font(texts[index].line.size_px);
    if (fonts_[index] == nullptr || !add_text(card, *fonts_[index], texts[index])) {
      return false;
    }
  }
  return true;
}

void Notice::on_tap(lv_event_t* const event) {
  auto* const notice = static_cast<Notice*>(lv_event_get_user_data(event));
  if (notice != nullptr && notice->timer_ != nullptr) {
    lv_timer_ready(notice->timer_);
  }
}

void Notice::on_timer(lv_timer_t* const timer) {
  auto* const notice = static_cast<Notice*>(lv_timer_get_user_data(timer));
  if (notice != nullptr) {
    notice->close();
  }
}

void Notice::close() {
  if (timer_ != nullptr) {
    lv_timer_delete(timer_);
    timer_ = nullptr;
  }
  glow_.detach();
  if (root_ != nullptr) {
    lv_obj_delete(root_);
    root_ = nullptr;
  }
  for (lv_font_t*& font : fonts_) {
    lv_tiny_ttf_destroy(font);
    font = nullptr;
  }
}

}
