#include "port_display.hpp"

#include "pitrig_features.hpp"

namespace pitrig::display {
namespace {

[[nodiscard]] lv_display_t* add_display(const driver::Configuration& hardware,
                                        const lvgl_port_display_cfg_t& display_config) {
  if (hardware.bus_type == driver::BusType::rgb) {
    const lvgl_port_display_rgb_cfg_t rgb_config = {
        .flags =
            {
                .bb_mode = hardware.bounce_buffers,
                .avoid_tearing = hardware.avoid_tearing,
            },
    };
    return lvgl_port_add_disp_rgb(&display_config, &rgb_config);
  }
  if (hardware.bus_type == driver::BusType::dsi) {
    const lvgl_port_display_dsi_cfg_t dsi_config = {
        .flags =
            {
                .avoid_tearing = hardware.avoid_tearing,
            },
    };
    return lvgl_port_add_disp_dsi(&display_config, &dsi_config);
  }
  return lvgl_port_add_disp(&display_config);
}

}

lv_color_format_t to_lvgl_color_format(const driver::ColorFormat color_format) {
  switch (color_format) {
    case driver::ColorFormat::rgb565:
      return LV_COLOR_FORMAT_RGB565;
    case driver::ColorFormat::rgb888:
      return LV_COLOR_FORMAT_RGB888;
  }
  return LV_COLOR_FORMAT_UNKNOWN;
}

lv_display_t* add_port_display(const driver::Configuration& hardware,
                               const lv_color_format_t color_format) {
  const lvgl_port_display_cfg_t display_config = {
      .io_handle = hardware.io,
      .panel_handle = hardware.panel,
      .control_handle = nullptr,
      .buffer_size = hardware.buffer_size,
      .double_buffer = hardware.double_buffer,
      .trans_size = 0,
      .hres = hardware.horizontal_resolution,
      .vres = hardware.vertical_resolution,
      .monochrome = false,
      .rotation =
          {
              .swap_xy = hardware.swap_xy,
              .mirror_x = hardware.mirror_x,
              .mirror_y = hardware.mirror_y,
          },
      .rounder_cb = nullptr,
      .color_format = color_format,
      .flags =
          {
              .buff_dma = hardware.buffer_in_dma_memory,
              .buff_spiram = hardware.buffer_in_psram,
              .sw_rotate = false,
              .swap_bytes = false,
              .full_refresh = false,
              .direct_mode = hardware.direct_mode,
              .full_strips = hardware.full_strips,
          },
  };
  return add_display(hardware, display_config);
}

Composition composition_of(const driver::Configuration& hardware) {
  const bool dsi = hardware.bus_type == driver::BusType::dsi;
  const bool whole_rows = dsi && hardware.full_strips;
  return {
      .whole_rows = whole_rows,
      .tear_free = dsi && (hardware.full_strips || hardware.direct_mode),
      .burst_scheduled = whole_rows && PITRIG_DISPLAY_VSYNC_LOCK != 0,
  };
}

}
