#include "panel_scan.hpp"

#include <algorithm>
#include <array>
#include <cstddef>
#include <cstdint>

#include "esp_log.h"
#include "esp_rom_gpio.h"
#include "esp_rom_sys.h"
#include "esp_timer.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "panel_bus.hpp"
#include "soc/gpio_sig_map.h"
#include "soc/gpio_struct.h"

namespace pitrig::display::drivers::t_display_s3 {
namespace {

constexpr char kTag[] = "t_display_scan";
constexpr std::uint8_t kNoOperation = 0x00;
constexpr std::uint8_t kGetScanLine = 0x45;
constexpr std::uint8_t kPorchControl = 0xB2;
constexpr std::uint8_t kFrameRateControl = 0xC6;
constexpr std::uint8_t kFastestFrameRate = 0x00;
constexpr int kPorchRows = 4;
constexpr int kScanRows = kHorizontalResolution + 2 * kPorchRows;
constexpr int kGuardRows = 8;
constexpr int kMinimumWindowRows = 6;
constexpr int kMaximumLeadPermille = 650;
constexpr int kWriteNsPerColumn = 2 * (1'000'000'000 / kPixelClockHz);
constexpr int kMinimumRowNs = 18'000;
constexpr int kMaximumRowNs = 40'000;
constexpr int kMeasureSamples = 60;
constexpr int kMeasureStepUs = 500;
constexpr int kMaximumWaitUs = 30'000;
constexpr int kSleepThresholdUs = 2'200;
constexpr int kPollLeadUs = 40;
constexpr int kPollStepUs = 15;
constexpr int kFirstHighPin = 32;

void take_pin(const gpio_num_t pin, const std::uint32_t level) {
  (void)gpio_set_level(pin, level);
  esp_rom_gpio_connect_out_signal(pin, SIG_GPIO_OUT_IDX, false, false);
}

[[nodiscard]] int read_byte() {
  (void)gpio_set_level(kReadPin, 0);
  esp_rom_delay_us(1);
  const std::uint32_t levels = GPIO.in1.val;
  (void)gpio_set_level(kReadPin, 1);
  esp_rom_delay_us(1);
  int value = 0;
  for (std::size_t bit = 0; bit < kDataPins.size(); ++bit) {
    value |= static_cast<int>((levels >> (kDataPins[bit] - kFirstHighPin)) & 1U) << bit;
  }
  return value;
}

void return_pins() {
  for (std::size_t bit = 0; bit < kDataPins.size(); ++bit) {
    (void)gpio_set_direction(kDataPins[bit], GPIO_MODE_OUTPUT);
    esp_rom_gpio_connect_out_signal(kDataPins[bit], LCD_DATA_OUT0_IDX + bit, false, false);
  }
  esp_rom_gpio_connect_out_signal(kDataCommandPin, LCD_DC_IDX, false, false);
  esp_rom_gpio_connect_out_signal(kWriteClockPin, LCD_PCLK_IDX, false, false);
  esp_rom_gpio_connect_out_signal(kChipSelectPin, LCD_CS_IDX, false, false);
}

}

void PanelScan::start(const esp_lcd_panel_io_handle_t io) {
  io_ = io;
  constexpr std::array<std::uint8_t, 5> kPorch = {kPorchRows, kPorchRows, 0x00, 0x33, 0x33};
  (void)esp_lcd_panel_io_tx_param(io, kPorchControl, kPorch.data(), kPorch.size());
  (void)esp_lcd_panel_io_tx_param(io, kFrameRateControl, &kFastestFrameRate, 1);
  row_ns_ = measure_row_ns();
  if (row_ns_ == 0) {
    ESP_LOGW(kTag, "Panel scan position is unreadable, frames are not synchronized");
  } else {
    ESP_LOGI(kTag, "Panel row takes %d ns", row_ns_);
  }
}

int PanelScan::read_row() const {
  (void)esp_lcd_panel_io_tx_param(io_, kNoOperation, nullptr, 0);
  take_pin(kChipSelectPin, 1);
  take_pin(kWriteClockPin, 1);
  take_pin(kDataCommandPin, 0);
  for (std::size_t bit = 0; bit < kDataPins.size(); ++bit) {
    take_pin(kDataPins[bit], (kGetScanLine >> bit) & 1U);
  }
  (void)gpio_set_level(kChipSelectPin, 0);
  (void)gpio_set_level(kWriteClockPin, 0);
  esp_rom_delay_us(1);
  (void)gpio_set_level(kWriteClockPin, 1);
  (void)gpio_set_level(kDataCommandPin, 1);
  for (const gpio_num_t pin : kDataPins) {
    (void)gpio_set_direction(pin, GPIO_MODE_INPUT);
  }
  (void)read_byte();
  const int high = read_byte();
  const int low = read_byte();
  (void)gpio_set_level(kChipSelectPin, 1);
  return_pins();
  return ((high << 8) | low) & 0x3FF;
}

int PanelScan::measure_row_ns() const {
  std::int64_t elapsed_us = 0;
  int rows = 0;
  int previous = read_row();
  std::int64_t previous_us = esp_timer_get_time();
  for (int sample = 0; sample < kMeasureSamples; ++sample) {
    esp_rom_delay_us(kMeasureStepUs);
    const int row = read_row();
    const std::int64_t now_us = esp_timer_get_time();
    if (row >= kScanRows + kGuardRows) {
      return 0;
    }
    if (row > previous) {
      rows += row - previous;
      elapsed_us += now_us - previous_us;
    }
    previous = row;
    previous_us = now_us;
  }
  if (rows < kScanRows) {
    return 0;
  }
  const int row_ns = static_cast<int>(elapsed_us * 1'000 / rows);
  return row_ns >= kMinimumRowNs && row_ns <= kMaximumRowNs ? row_ns : 0;
}

void PanelScan::wait_until_safe(const int first_row, const int end_row, const int columns) const {
  if (row_ns_ == 0) {
    return;
  }
  const int lead_permille =
      std::min(kMaximumLeadPermille, columns * kWriteNsPerColumn * 900 / row_ns_);
  const int latest_row = kScanRows + first_row - kGuardRows;
  const int threshold =
      std::min(end_row - (end_row - first_row) * lead_permille / 1'000 + kGuardRows,
               latest_row - kMinimumWindowRows);
  const std::int64_t deadline_us = esp_timer_get_time() + kMaximumWaitUs;
  while (esp_timer_get_time() < deadline_us) {
    const int row = read_row();
    const bool behind = row >= threshold && row < latest_row;
    const bool ahead = row + kGuardRows < first_row;
    if (behind || ahead) {
      return;
    }
    const int rows_left = row < threshold ? threshold - row : kScanRows - row + first_row;
    const int wait_us = rows_left * row_ns_ / 1'000;
    if (wait_us > kSleepThresholdUs) {
      vTaskDelay(1);
    } else {
      esp_rom_delay_us(wait_us > kPollLeadUs + kPollStepUs ? wait_us - kPollLeadUs : kPollStepUs);
    }
  }
}

}
