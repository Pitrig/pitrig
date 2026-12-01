#include "json_layers.hpp"

#include <cstdint>
#include <string_view>

#include "configuration_schema_generated.hpp"
#include "json_readers.hpp"
#include "json_widgets.hpp"

namespace pitrig::configuration::json {
namespace {

constexpr std::string_view kName = "shared_layer";

[[nodiscard]] bool parse_layer_screen(const cJSON* const object, LayerScreen& screen,
                                      ValidationFailure& failure) {
  constexpr std::string_view kScreenName = "shared_layer.screens";
  return valid_object(object, schema::kLayerScreenKeys, kScreenName, failure) &&
         read_text(object, "screen", screen.screen, kScreenName, failure) &&
         read_integer(object, "x", screen.x, kScreenName, failure) &&
         read_integer(object, "y", screen.y, kScreenName, failure);
}

[[nodiscard]] bool parse_layer(const cJSON* const object, DashboardConfiguration& dashboard,
                               const std::uint8_t layer_index, ValidationFailure& failure) {
  SharedLayerConfiguration& layer = dashboard.shared_layers[layer_index];
  if (!valid_object(object, schema::kSharedLayerConfigurationKeys, kName, failure) ||
      !read_text(object, "id", layer.id, kName, failure) ||
      !read_array(object, "screens", layer.screens, layer.screen_count, kName,
                  ValidationError::invalid_screen, failure,
                  [&failure](const cJSON* const item, LayerScreen& screen) {
                    return parse_layer_screen(item, screen, failure);
                  },
                  "screens")) {
    return false;
  }
  const cJSON* const widgets = member(object, "widgets");
  if (widgets == nullptr) {
    return true;
  }
  if (!cJSON_IsArray(widgets)) {
    return reject(failure, ValidationError::malformed, kName, "widgets");
  }
  const int count = cJSON_GetArraySize(widgets);
  if (count > static_cast<int>(layer.widgets.size())) {
    return reject(failure, ValidationError::out_of_range, kName, "widgets");
  }
  for (int index = 0; index < count; ++index) {
    if (!parse_widget(cJSON_GetArrayItem(widgets, index), dashboard,
                      ReferenceTable{layer.widgets, &layer.widget_count},
                      layer_surface(layer_index), ParentRef{}, 0, failure)) {
      if (failure.widget_index < 0) {
        failure.widget_index = static_cast<std::int16_t>(index);
      }
      return false;
    }
  }
  return true;
}

}

bool parse_shared_layers(const cJSON* const array, DashboardConfiguration& dashboard,
                         ValidationFailure& failure) {
  if (array == nullptr) {
    return true;
  }
  if (!cJSON_IsArray(array) ||
      cJSON_GetArraySize(array) > static_cast<int>(dashboard.shared_layers.size())) {
    return reject(failure, ValidationError::invalid_screen, "dashboard", "shared_layers");
  }
  const int count = cJSON_GetArraySize(array);
  for (int index = 0; index < count; ++index) {
    if (!parse_layer(cJSON_GetArrayItem(array, index), dashboard,
                     static_cast<std::uint8_t>(index), failure)) {
      failure.screen_index = layer_surface(static_cast<std::size_t>(index));
      return false;
    }
  }
  dashboard.shared_layer_count = static_cast<std::uint8_t>(count);
  return true;
}

}
