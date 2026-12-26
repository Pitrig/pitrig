#pragma once

#include <array>
#include <cstddef>
#include <string_view>

#include "lvgl.h"
#include "splash_glow.hpp"

namespace pitrig::dashboard::update_notice {

struct Layout;

class Notice final {
 public:
  Notice() = default;
  Notice(const Notice&) = delete;
  Notice& operator=(const Notice&) = delete;

  [[nodiscard]] bool show(lv_display_t* display, lv_obj_t* layer, std::string_view offered,
                          std::string_view installed);

 private:
  static constexpr std::size_t kTextCount = 4;

  static void on_tap(lv_event_t* event);
  static void on_timer(lv_timer_t* timer);
  [[nodiscard]] lv_obj_t* add_card(lv_display_t* display, lv_obj_t* layer, const Layout& layout);
  [[nodiscard]] bool add_texts(lv_obj_t* card, const Layout& layout, std::string_view offered,
                               std::string_view installed);
  void close();

  boot_splash::Glow glow_{};
  std::array<lv_font_t*, kTextCount> fonts_{};
  lv_obj_t* root_{};
  lv_timer_t* timer_{};
};

}
