#include "validation/layer_rules.hpp"

#include <cstdint>
#include <cstdlib>
#include <string_view>

#include "validation/document_rules.hpp"
#include "validation/value_rules.hpp"

namespace pitrig::configuration::validation {
namespace {

[[nodiscard]] bool names_screen(const DashboardConfiguration& dashboard,
                                const std::string_view id) {
  for (std::size_t index = 0; index < dashboard.screen_count; ++index) {
    if (text_view(dashboard.screens[index].id) == id) {
      return true;
    }
  }
  return false;
}

[[nodiscard]] bool valid_identity(const DashboardConfiguration& dashboard,
                                  const std::size_t layer_index) {
  const std::string_view id = text_view(dashboard.shared_layers[layer_index].id);
  if (!terminated(dashboard.shared_layers[layer_index].id) || id.empty() ||
      names_screen(dashboard, id)) {
    return false;
  }
  for (std::size_t other = 0; other < layer_index; ++other) {
    if (text_view(dashboard.shared_layers[other].id) == id) {
      return false;
    }
  }
  return true;
}

[[nodiscard]] bool valid_screens(const DashboardConfiguration& dashboard,
                                 const SharedLayerConfiguration& layer,
                                 const DisplayValidationProfile& display) {
  if (layer.screen_count == 0 || layer.screen_count > layer.screens.size()) {
    return false;
  }
  for (std::size_t index = 0; index < layer.screen_count; ++index) {
    const LayerScreen& entry = layer.screens[index];
    const std::string_view screen = text_view(entry.screen);
    if (!terminated(entry.screen) || !names_screen(dashboard, screen) ||
        std::abs(entry.x) >= display.width || std::abs(entry.y) >= display.height) {
      return false;
    }
    for (std::size_t other = 0; other < index; ++other) {
      if (text_view(layer.screens[other].screen) == screen) {
        return false;
      }
    }
  }
  return true;
}

}

bool validate_shared_layers(const DashboardConfiguration& dashboard,
                            const DisplayValidationProfile& display, Validator& validator,
                            std::size_t& referenced_widgets, std::size_t& action_count,
                            ValidationFailure& failure) {
  if (dashboard.shared_layer_count > dashboard.shared_layers.size()) {
    return reject(failure, ValidationError::invalid_screen, "dashboard.shared_layers");
  }
  for (std::size_t index = 0; index < dashboard.shared_layer_count; ++index) {
    const SharedLayerConfiguration& layer = dashboard.shared_layers[index];
    const std::uint8_t surface = layer_surface(index);
    if (!valid_identity(dashboard, index)) {
      (void)reject(failure, ValidationError::invalid_screen, "shared_layer", "id");
      failure.screen_index = surface;
      return false;
    }
    if (!valid_screens(dashboard, layer, display)) {
      (void)reject(failure, ValidationError::invalid_screen, "shared_layer", "screens");
      failure.screen_index = surface;
      return false;
    }
    if (layer.widget_count > layer.widgets.size()) {
      (void)reject(failure, ValidationError::invalid_screen, "shared_layer", "widgets");
      failure.screen_index = surface;
      return false;
    }
    referenced_widgets += layer.widget_count;
    validator.set_parent_origin(0, 0);
    if (!validate_references(dashboard, layer.widgets, layer.widget_count, surface,
                             WidgetParentKind::screen, 0, validator, action_count, failure)) {
      failure.screen_index = surface;
      return false;
    }
  }
  return true;
}

}
