#pragma once

#include "display.hpp"
#include "display_driver_configuration.hpp"
#include "esp_lvgl_port.h"

namespace pitrig::display {

[[nodiscard]] lv_color_format_t to_lvgl_color_format(driver::ColorFormat color_format);

[[nodiscard]] lv_display_t* add_port_display(const driver::Configuration& hardware,
                                             lv_color_format_t color_format);

[[nodiscard]] Composition composition_of(const driver::Configuration& hardware);

}
