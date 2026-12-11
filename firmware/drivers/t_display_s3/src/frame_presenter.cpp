#include "frame_presenter.hpp"

#include <algorithm>
#include <cstring>

#include "esp_cache.h"
#include "esp_heap_caps.h"
#include "esp_rom_sys.h"

namespace pitrig::display::drivers::t_display_s3 {
namespace {

constexpr std::uint8_t kNoOperation = 0x00;
constexpr std::uint8_t kColumnAddress = 0x2A;
constexpr std::uint8_t kRowAddress = 0x2B;
constexpr std::uint8_t kMemoryWrite = 0x2C;
constexpr std::uint8_t kMemoryWriteContinue = 0x3C;
constexpr int kColumnGap = 35;
constexpr std::size_t kCacheLineBytes = 64;
constexpr std::size_t kFrameBytes =
    kHorizontalResolution * kVerticalResolution * sizeof(std::uint16_t);
constexpr int kTransferPollUs = 3;

}

bool FramePresenter::start(const esp_lcd_panel_io_handle_t io, const bool turned) {
  io_ = io;
  turned_ = turned;
  frame_ = static_cast<std::uint16_t*>(
      heap_caps_aligned_calloc(kCacheLineBytes, 1, kFrameBytes, MALLOC_CAP_SPIRAM));
  for (std::uint16_t*& chunk : chunks_) {
    chunk = static_cast<std::uint16_t*>(heap_caps_aligned_alloc(
        kCacheLineBytes, kMaximumTransferBytes, MALLOC_CAP_INTERNAL | MALLOC_CAP_DMA));
  }
  copied_ = xSemaphoreCreateCountingStatic(copies_.size(), 0, &copied_storage_);
  if (frame_ == nullptr || chunks_[0] == nullptr || chunks_[1] == nullptr || copied_ == nullptr) {
    return false;
  }
  async_memcpy_config_t config = ASYNC_MEMCPY_DEFAULT_CONFIG();
  config.backlog = copies_.size();
  config.dma_burst_size = kCacheLineBytes;
  if (esp_async_memcpy_install(&config, &copier_) != ESP_OK) {
    copier_ = nullptr;
  }
  scan_.start(io);
  return true;
}

void FramePresenter::stop() {
  if (copied_ != nullptr) {
    wait_for_copies();
    vSemaphoreDelete(copied_);
    copied_ = nullptr;
  }
  if (copier_ != nullptr) {
    (void)esp_async_memcpy_uninstall(copier_);
    copier_ = nullptr;
  }
  for (std::uint16_t*& chunk : chunks_) {
    heap_caps_free(chunk);
    chunk = nullptr;
  }
  heap_caps_free(frame_);
  frame_ = nullptr;
  area_count_ = 0;
  attached_ = false;
}

void FramePresenter::present(const driver::FrameStrip& strip) {
  attach_transfer_callback();
  const bool in_background = !strip.last && copy_in_background(strip);
  if (!in_background) {
    copy_now(strip);
  }
  add_area({strip.x, strip.y, strip.x + strip.width, strip.y + strip.height});
  if (strip.last) {
    wait_for_copies();
    join_areas();
    send_areas();
    area_count_ = 0;
  }
  if (!in_background) {
    strip.release(strip.context);
  }
}

bool FramePresenter::on_transferred(esp_lcd_panel_io_handle_t, esp_lcd_panel_io_event_data_t*,
                                    void* const context) {
  static_cast<FramePresenter*>(context)->transfers_.fetch_sub(1, std::memory_order_release);
  return false;
}

bool FramePresenter::on_copied(async_memcpy_handle_t, async_memcpy_event_t*, void* const context) {
  const PendingCopy copy = *static_cast<const PendingCopy*>(context);
  BaseType_t woken = pdFALSE;
  copy.release(copy.context);
  (void)xSemaphoreGiveFromISR(copy.finished, &woken);
  return woken == pdTRUE;
}

void FramePresenter::attach_transfer_callback() {
  if (attached_) {
    return;
  }
  const esp_lcd_panel_io_callbacks_t callbacks = {.on_color_trans_done = on_transferred};
  attached_ = esp_lcd_panel_io_register_event_callbacks(io_, &callbacks, this) == ESP_OK;
}

bool FramePresenter::copy_in_background(const driver::FrameStrip& strip) {
  if (copier_ == nullptr || strip.width != kHorizontalResolution ||
      pending_copies_ >= copies_.size()) {
    return false;
  }
  std::uint16_t* const target = frame_ + strip.y * kHorizontalResolution;
  const std::size_t bytes =
      static_cast<std::size_t>(strip.width * strip.height) * sizeof(std::uint16_t);
  (void)esp_cache_msync(target, bytes,
                        ESP_CACHE_MSYNC_FLAG_DIR_C2M | ESP_CACHE_MSYNC_FLAG_INVALIDATE);
  PendingCopy& copy = copies_[pending_copies_];
  copy = {.finished = copied_, .release = strip.release, .context = strip.context};
  if (esp_async_memcpy(copier_, target, const_cast<void*>(strip.pixels), bytes, on_copied,
                       &copy) != ESP_OK) {
    return false;
  }
  ++pending_copies_;
  return true;
}

void FramePresenter::copy_now(const driver::FrameStrip& strip) {
  const auto* source = static_cast<const std::uint16_t*>(strip.pixels);
  std::uint16_t* target = frame_ + strip.y * kHorizontalResolution + strip.x;
  for (int line = 0; line < strip.height; ++line) {
    std::memcpy(target, source, static_cast<std::size_t>(strip.width) * sizeof(std::uint16_t));
    source += strip.width;
    target += kHorizontalResolution;
  }
}

void FramePresenter::wait_for_copies() {
  for (; pending_copies_ > 0; --pending_copies_) {
    (void)xSemaphoreTake(copied_, portMAX_DELAY);
  }
}

void FramePresenter::add_area(const Area& area) {
  if (area_count_ > 0) {
    Area& last = areas_[area_count_ - 1];
    if (last.left == area.left && last.right == area.right && last.bottom == area.top) {
      last.bottom = area.bottom;
      return;
    }
    if (area_count_ == areas_.size()) {
      last = {std::min(last.left, area.left), std::min(last.top, area.top),
              std::max(last.right, area.right), std::max(last.bottom, area.bottom)};
      return;
    }
  }
  areas_[area_count_++] = area;
}

void FramePresenter::join_areas() {
  Area bounds = areas_[0];
  int changed_pixels = 0;
  for (const Area& area : std::span(areas_).first(area_count_)) {
    changed_pixels += (area.right - area.left) * (area.bottom - area.top);
    bounds = {std::min(bounds.left, area.left), std::min(bounds.top, area.top),
              std::max(bounds.right, area.right), std::max(bounds.bottom, area.bottom)};
  }
  const int bounds_pixels = (bounds.right - bounds.left) * (bounds.bottom - bounds.top);
  if (bounds_pixels * 2 < changed_pixels * 3) {
    areas_[0] = bounds;
    area_count_ = 1;
  }
}

void FramePresenter::send_areas() {
  const auto areas = std::span(areas_).first(area_count_);
  std::sort(areas.begin(), areas.end(), [this](const Area& first, const Area& second) {
    return first_panel_row(first) < first_panel_row(second);
  });
  for (const Area& area : areas) {
    send(area);
  }
}

int FramePresenter::first_panel_row(const Area& area) const {
  return turned_ ? area.left : kHorizontalResolution - area.right;
}

int FramePresenter::end_panel_row(const Area& area) const {
  return turned_ ? area.right : kHorizontalResolution - area.left;
}

void FramePresenter::send(const Area& area) {
  const int start = first_panel_row(area);
  const int end = end_panel_row(area);
  const int columns = area.bottom - area.top;
  int row = start;
  int chunk_end = std::min(start + kChunkRows, end);
  std::size_t chunk = 0;
  rotate(chunks_[chunk], area, row, chunk_end);
  set_window(area, start, end);
  scan_.wait_until_safe(start, end, columns);
  while (row < end) {
    const auto bytes =
        static_cast<std::size_t>((chunk_end - row) * columns) * sizeof(std::uint16_t);
    transfers_.fetch_add(1, std::memory_order_acquire);
    if (esp_lcd_panel_io_tx_color(io_, row == start ? kMemoryWrite : kMemoryWriteContinue,
                                  chunks_[chunk], bytes) != ESP_OK) {
      transfers_.fetch_sub(1, std::memory_order_release);
    }
    row = chunk_end;
    if (row < end) {
      chunk_end = std::min(row + kChunkRows, end);
      chunk ^= 1U;
      while (transfers_.load(std::memory_order_acquire) > 1) {
        esp_rom_delay_us(kTransferPollUs);
      }
      rotate(chunks_[chunk], area, row, chunk_end);
    }
  }
  (void)esp_lcd_panel_io_tx_param(io_, kNoOperation, nullptr, 0);
}

void FramePresenter::set_window(const Area& area, const int first_row, const int end_row) {
  const int first_column = turned_ ? kVerticalResolution - area.bottom : area.top;
  const int last_column = turned_ ? kVerticalResolution - 1 - area.top : area.bottom - 1;
  const std::array<std::uint8_t, 4> columns = {
      0, static_cast<std::uint8_t>(kColumnGap + first_column), 0,
      static_cast<std::uint8_t>(kColumnGap + last_column)};
  const std::array<std::uint8_t, 4> rows = {
      static_cast<std::uint8_t>(first_row >> 8), static_cast<std::uint8_t>(first_row),
      static_cast<std::uint8_t>((end_row - 1) >> 8), static_cast<std::uint8_t>(end_row - 1)};
  (void)esp_lcd_panel_io_tx_param(io_, kColumnAddress, columns.data(), columns.size());
  (void)esp_lcd_panel_io_tx_param(io_, kRowAddress, rows.data(), rows.size());
}

template <bool kTurned>
void FramePresenter::rotate_as(std::uint16_t* const target, const Area& area, const int first_row,
                               const int end_row) const {
  constexpr int kStep = kTurned ? 1 : -1;
  const int columns = area.bottom - area.top;
  const int first_pixel = kTurned ? first_row : kHorizontalResolution - 1 - first_row;
  for (int column = 0; column < columns; ++column) {
    const int line = kTurned ? area.bottom - 1 - column : area.top + column;
    const std::uint16_t* source = frame_ + line * kHorizontalResolution + first_pixel;
    std::uint16_t* pixel = target + column;
    for (int row = first_row; row < end_row; ++row) {
      *pixel = *source;
      source += kStep;
      pixel += columns;
    }
  }
}

void FramePresenter::rotate(std::uint16_t* const target, const Area& area, const int first_row,
                            const int end_row) const {
  if (turned_) {
    rotate_as<true>(target, area, first_row, end_row);
  } else {
    rotate_as<false>(target, area, first_row, end_row);
  }
}

}
