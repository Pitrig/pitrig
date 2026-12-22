#include <algorithm>
#include <cstddef>
#include <cstdint>
#include <cstdlib>
#include <sstream>

#include "board.hpp"
#include "dashboard_composition.hpp"
#include "dashboard_target.hpp"
#include "esp_lvgl_port.h"

namespace pitrig::host {
namespace {

namespace composition = dashboard_composition;

constexpr int kDrawRows = 40;
constexpr int kScreenCommandFrames = 3;
constexpr std::size_t kDrawBufferAlignment =
    std::max<std::size_t>(LV_DRAW_BUF_ALIGN, alignof(std::max_align_t));

void flush(lv_display_t* const display, const lv_area_t*, std::uint8_t*) {
  lv_display_flush_ready(display);
}

}

std::string Board::show(const std::uint8_t screen, const bool before_its_animation) {
  controls::DashboardTarget* const target = composition::control_target();
  if (target == nullptr ||
      !target->post({.kind = controls::CommandKind::show_screen, .screen = screen})) {
    return "the screen command was not taken";
  }
  frames(kScreenCommandFrames, before_its_animation);
  if (before_its_animation && screen_change() != ScreenChange::waiting) {
    return "no screen change waits for its animation";
  }
  std::ostringstream shown;
  shown << "active=" << static_cast<int>(target->active_screen());
  return shown.str();
}

std::string Board::rebuild_in_screen_change(const configuration::ConfigurationDocument document,
                                            const std::span<const std::uint8_t> payload) {
  if (screen_change() == ScreenChange::none) {
    return "no screen change was running";
  }
  const std::string failed = apply(document, payload);
  if (!failed.empty()) {
    return failed;
  }
  return rebuilt_ ? std::string{} : "the screens were updated, not built again";
}

Board::ScreenChange Board::screen_change() const {
  if (display_ == nullptr || !lvgl_port_lock(0)) {
    return ScreenChange::none;
  }
  const bool loading = lv_display_get_screen_loading(display_) != nullptr;
  const bool leaving = lv_display_get_screen_prev(display_) != nullptr;
  lvgl_port_unlock();
  if (leaving) {
    return ScreenChange::sliding;
  }
  return loading ? ScreenChange::waiting : ScreenChange::none;
}

std::uint32_t Board::widgets_on_screen() const {
  if (display_ == nullptr || !lvgl_port_lock(0)) {
    return 0;
  }
  const std::uint32_t count = lv_obj_get_child_count(lv_display_get_screen_active(display_));
  lvgl_port_unlock();
  return count;
}

void Board::create_display() {
  if (display_ != nullptr) {
    return;
  }
  display_ = lv_display_create(profile_.display.width, profile_.display.height);
  const std::uint32_t stride = lv_draw_buf_width_to_stride(
      static_cast<std::uint32_t>(profile_.display.width), lv_display_get_color_format(display_));
  draw_buffer_.size = (stride * kDrawRows + kDrawBufferAlignment - 1) / kDrawBufferAlignment *
                      kDrawBufferAlignment;
  draw_buffer_.bytes =
      static_cast<std::uint8_t*>(std::aligned_alloc(kDrawBufferAlignment, draw_buffer_.size));
  if (draw_buffer_.bytes == nullptr) {
    std::abort();
  }
  lv_display_set_buffers(display_, draw_buffer_.bytes, nullptr,
                         static_cast<std::uint32_t>(draw_buffer_.size),
                         LV_DISPLAY_RENDER_MODE_PARTIAL);
  lv_display_set_flush_cb(display_, &flush);
}

}
