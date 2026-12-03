#pragma once

#include "esp_lcd_panel_io.h"

namespace pitrig::display::drivers::t_display_s3 {

class PanelScan {
 public:
  void start(esp_lcd_panel_io_handle_t io);
  void wait_until_safe(int first_row, int end_row, int columns) const;

 private:
  [[nodiscard]] int read_row() const;
  [[nodiscard]] int measure_row_ns() const;

  esp_lcd_panel_io_handle_t io_{};
  int row_ns_{};
};

}
