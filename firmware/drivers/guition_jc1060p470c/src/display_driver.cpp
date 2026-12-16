#include "display_driver_configuration.hpp"

#include <cstddef>
#include <cstdint>

#include "color_profile.hpp"
#include "esp_err.h"
#include "esp_log.h"
#include "guition_jc1060p470c_display_driver.hpp"
#include "panel.h"
#include "pitrig_features.hpp"

namespace pitrig::display::drivers::guition_jc1060p470c {
namespace {

constexpr char kTag[] = "guition_jc1060";
constexpr std::uint32_t kHorizontalResolution = 1'024;
constexpr std::uint32_t kVerticalResolution = 600;

constexpr bool kTrueColor = PITRIG_DISPLAY_COLOR_24BIT != 0;
constexpr driver::ColorFormat kColorFormat =
    kTrueColor ? driver::ColorFormat::rgb888 : driver::ColorFormat::rgb565;

struct Hardware {
  esp_lcd_panel_io_handle_t io;
  esp_lcd_panel_handle_t panel;
};

Hardware panel_hardware;

[[nodiscard]] Hardware& hardware_of(void* const context) {
  return *static_cast<Hardware*>(context);
}

const driver::Panel kPanels[] = {
    {.color_profile = &kColorProfile},
    {.color_profile = nullptr},
};

void release(void* const context) {
  Hardware& hardware = hardware_of(context);
  pitrig_jc1060p470c_panel_release(&hardware.io, &hardware.panel);
}

driver::Configuration initialize(void* const context, const std::uint8_t panel,
                                 const bool turned) {
  Hardware& hardware = hardware_of(context);
  ESP_LOGI(kTag, "Initializing 1024x600 JD9165 MIPI-DSI %s display, panel index %u",
           kTrueColor ? "RGB888" : "RGB565", static_cast<unsigned>(panel));
  if (pitrig_jc1060p470c_panel_initialize(&hardware.io, &hardware.panel, panel) != ESP_OK) {
    ESP_LOGE(kTag, "JD9165 panel did not come up");
    return {};
  }

  constexpr bool kPanelBuffers = PITRIG_DISPLAY_RENDER_DIRECT != 0;
  return {
      .io = hardware.io,
      .panel = hardware.panel,
      .horizontal_resolution = kHorizontalResolution,
      .vertical_resolution = kVerticalResolution,
      .buffer_size = kPanelBuffers ? kHorizontalResolution * kVerticalResolution
                                   : kHorizontalResolution *
                                         (PITRIG_DISPLAY_RENDER_FULL_STRIPS != 0 ? 60 : 40),
      .swap_xy = false,
      .mirror_x = turned,
      .mirror_y = turned,
      .bus_type = driver::BusType::dsi,
      .color_format = kColorFormat,
      .double_buffer = true,
      .buffer_in_dma_memory = !kPanelBuffers && !kTrueColor,
      .buffer_in_psram = !kPanelBuffers && kTrueColor,
      .bounce_buffers = false,
      .avoid_tearing = kPanelBuffers,
      .direct_mode = PITRIG_DISPLAY_RENDER_DIRECT != 0,
      .full_strips = PITRIG_DISPLAY_RENDER_FULL_STRIPS != 0,
  };
}

void on_display_ready(void*) {
  if (pitrig_jc1060p470c_backlight_on() != ESP_OK) {
    ESP_LOGW(kTag, "Backlight did not turn on");
  }
  ESP_LOGI(kTag, "Display driver ready");
}

const driver::Driver kDriver{
    .name = "guition_jc1060p470c",
    .context = &panel_hardware,
    .initialize = initialize,
    .release = release,
    .on_display_ready = on_display_ready,
    .backlight_pin = PITRIG_JC1060P470C_BACKLIGHT_GPIO,
    .panels = kPanels,
};

}

const driver::Driver& get() { return kDriver; }

}
