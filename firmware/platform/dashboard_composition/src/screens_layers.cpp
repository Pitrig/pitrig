#include <array>
#include <cstddef>
#include <cstdint>
#include <string_view>

#include "application_configuration.hpp"
#include "dashboard_screens.hpp"
#include "dashboard_state.hpp"
#include "lvgl.h"
#include "screen_navigation.hpp"

namespace pitrig::dashboard_composition::screens {
namespace {

lv_obj_t* create_layer_root(lv_display_t* const display, const std::size_t position) {
  lv_obj_t* const root = lv_obj_create(lv_display_get_layer_top(display));
  if (root == nullptr) {
    return nullptr;
  }
  lv_obj_remove_style_all(root);
  lv_obj_remove_flag(root, LV_OBJ_FLAG_CLICKABLE);
  lv_obj_remove_flag(root, LV_OBJ_FLAG_SCROLLABLE);
  lv_obj_remove_flag(root, LV_OBJ_FLAG_SCROLL_CHAIN);
  lv_obj_remove_flag(root, LV_OBJ_FLAG_GESTURE_BUBBLE);
  lv_obj_add_flag(root, LV_OBJ_FLAG_OVERFLOW_VISIBLE);
  lv_obj_add_flag(root, LV_OBJ_FLAG_HIDDEN);
  lv_obj_set_size(root, lv_display_get_horizontal_resolution(display),
                  lv_display_get_vertical_resolution(display));
  lv_obj_move_to_index(root, static_cast<std::int32_t>(position));
  return root;
}

std::size_t screen_of(const configuration::DashboardConfiguration& document,
                      const std::string_view id) {
  for (std::size_t index = 0; index < document.screen_count; ++index) {
    if (configuration::text_view(document.screens[index].id) == id) {
      return index;
    }
  }
  return configuration::kMaximumScreens;
}

}

std::size_t create_layers(lv_display_t* const display,
                          const configuration::ApplicationConfiguration& configuration,
                          Dashboard& dashboard) {
  const std::size_t count = configuration.dashboard.shared_layer_count;
  std::size_t created{};
  for (std::size_t index = 0; index < count && index < dashboard.layers.size(); ++index) {
    lv_obj_t* const root = create_layer_root(display, index);
    if (root == nullptr) {
      break;
    }
    dashboard.layers[index] = root;
    ++created;
  }
  return created;
}

void release_layers(Dashboard& dashboard) {
  for (lv_obj_t*& root : dashboard.layers) {
    if (root != nullptr) {
      lv_obj_delete(root);
      root = nullptr;
    }
  }
}

void attach_layers(const configuration::ApplicationConfiguration& configuration,
                   Dashboard& dashboard) {
  const configuration::DashboardConfiguration& document = configuration.dashboard;
  std::array<dashboard::navigation::LayerView, configuration::kMaximumSharedLayers> views{};
  std::size_t count{};
  for (std::size_t index = 0; index < document.shared_layer_count; ++index) {
    if (dashboard.layers[index] == nullptr) {
      continue;
    }
    const configuration::SharedLayerConfiguration& layer = document.shared_layers[index];
    dashboard::navigation::LayerView& view = views[count++];
    view.root = dashboard.layers[index];
    for (std::size_t entry = 0; entry < layer.screen_count; ++entry) {
      const std::size_t screen =
          screen_of(document, configuration::text_view(layer.screens[entry].screen));
      if (screen >= configuration::kMaximumScreens) {
        continue;
      }
      view.screens |= 1U << screen;
      view.x[screen] = layer.screens[entry].x;
      view.y[screen] = layer.screens[entry].y;
    }
  }
  dashboard.navigation.set_layers(std::span{views}.first(count));
}

}
