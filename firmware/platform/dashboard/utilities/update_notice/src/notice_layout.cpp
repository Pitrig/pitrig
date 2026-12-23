#include "notice_layout.hpp"

#include <algorithm>
#include <iterator>

#include "logo_image.hpp"
#include "sdkconfig.h"

namespace pitrig::dashboard::update_notice {
namespace {

using boot_splash::logo_image;

extern const std::uint8_t kSmallLogoData[] asm("_binary_logo_320x170_rgb565_start");

constexpr lv_image_dsc_t kSmallLogo = logo_image(kSmallLogoData, 85);

#if CONFIG_IDF_TARGET_ESP32P4
extern const std::uint8_t kLargeLogoData[] asm("_binary_logo_120x120_rgb565_start");

constexpr lv_image_dsc_t kLargeLogo = logo_image(kLargeLogoData, 120);
#endif

constexpr Layout kLayouts[] = {
#if CONFIG_IDF_TARGET_ESP32P4
    {
        .width = 620,
        .height = 336,
        .corner = 38,
        .border = 6,
        .logo = &kLargeLogo,
        .logo_corner = 18,
        .logo_x = 46,
        .logo_y = 67,
        .text_x = 206,
        .divider_y = 230,
        .title = {.size_px = 28, .baseline = 74, .spacing = 3},
        .offered = {.size_px = 88, .baseline = 154},
        .installed = {.size_px = 31, .baseline = 200},
        .action = {.size_px = 37, .baseline = 290},
    },
#endif
    {
        .width = 416,
        .height = 236,
        .corner = 28,
        .border = 5,
        .logo = &kSmallLogo,
        .logo_corner = 13,
        .logo_x = 32,
        .logo_y = 46,
        .text_x = 141,
        .divider_y = 162,
        .title = {.size_px = 20, .baseline = 52, .spacing = 2},
        .offered = {.size_px = 62, .baseline = 108},
        .installed = {.size_px = 22, .baseline = 140},
        .action = {.size_px = 26, .baseline = 205},
    },
    {
        .width = 320,
        .height = 170,
        .corner = 22,
        .border = 4,
        .logo = &kSmallLogo,
        .logo_corner = 13,
        .logo_x = 18,
        .logo_y = 20,
        .text_x = 120,
        .divider_y = 118,
        .title = {.size_px = 15, .baseline = 34, .spacing = 1},
        .offered = {.size_px = 46, .baseline = 77},
        .installed = {.size_px = 17, .baseline = 102},
        .action = {.size_px = 20, .baseline = 148},
    },
};

}

const Layout* layout_for(const lv_display_t* const display) {
  const std::int32_t width = lv_display_get_horizontal_resolution(display);
  const std::int32_t height = lv_display_get_vertical_resolution(display);
  const Layout* const layout =
      std::find_if(std::begin(kLayouts), std::end(kLayouts), [width, height](const Layout& each) {
        return each.width <= width && each.height <= height;
      });
  return layout == std::end(kLayouts) ? nullptr : layout;
}

}
