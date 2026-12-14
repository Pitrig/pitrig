#pragma once

#include <array>
#include <atomic>
#include <cstddef>
#include <cstdint>
#include <span>

#include "display_driver.hpp"
#include "esp_async_memcpy.h"
#include "esp_lcd_panel_io.h"
#include "freertos/FreeRTOS.h"
#include "freertos/semphr.h"
#include "panel_bus.hpp"
#include "panel_scan.hpp"

namespace pitrig::display::drivers::t_display_s3 {

class FramePresenter {
 public:
  static constexpr int kChunkRows = 32;
  static constexpr std::size_t kMaximumTransferBytes =
      kChunkRows * kVerticalResolution * sizeof(std::uint16_t);

  [[nodiscard]] bool start(esp_lcd_panel_io_handle_t io, bool turned);
  void stop();
  void present(const driver::FrameStrip& strip);

 private:
  struct Area {
    int left;
    int top;
    int right;
    int bottom;
  };
  struct PendingCopy {
    SemaphoreHandle_t finished;
    void (*release)(void* context);
    void* context;
  };
  static constexpr std::size_t kMaximumAreas = 32;

  static bool on_transferred(esp_lcd_panel_io_handle_t io, esp_lcd_panel_io_event_data_t* event,
                             void* context);
  static bool on_copied(async_memcpy_handle_t handle, async_memcpy_event_t* event, void* context);

  void attach_transfer_callback();
  [[nodiscard]] bool copy_in_background(const driver::FrameStrip& strip);
  void copy_now(const driver::FrameStrip& strip);
  void wait_for_copies();
  void add_area(const Area& area);
  void join_areas();
  void send_areas();
  void send(const Area& area);
  [[nodiscard]] int first_panel_row(const Area& area) const;
  [[nodiscard]] int end_panel_row(const Area& area) const;
  void set_window(const Area& area, int first_row, int end_row);
  void rotate(std::uint16_t* target, const Area& area, int first_row, int end_row) const;
  template <bool kTurned>
  void rotate_as(std::uint16_t* target, const Area& area, int first_row, int end_row) const;

  esp_lcd_panel_io_handle_t io_{};
  PanelScan scan_{};
  std::uint16_t* frame_{};
  std::array<std::uint16_t*, 2> chunks_{};
  std::array<Area, kMaximumAreas> areas_{};
  std::size_t area_count_{};
  async_memcpy_handle_t copier_{};
  StaticSemaphore_t copied_storage_{};
  SemaphoreHandle_t copied_{};
  std::array<PendingCopy, 8> copies_{};
  std::size_t pending_copies_{};
  std::atomic<int> transfers_{};
  bool attached_{};
  bool turned_{};
};

}
