#include "configuration_json.hpp"

#include <algorithm>
#include <cstdint>
#include <memory>
#include <span>
#include <string_view>
#include <type_traits>

#include "cJSON.h"
#include "configuration_schema_generated.hpp"
#include "json_controls.hpp"
#include "json_fields.hpp"
#include "json_hardware.hpp"
#include "json_layers.hpp"
#include "json_readers.hpp"
#include "json_value_pipeline.hpp"
#include "json_widgets.hpp"
#include "sdkconfig.h"

namespace pitrig::configuration {
using namespace json;  // NOLINT(google-build-using-namespace)
namespace {

using Json = std::unique_ptr<cJSON, decltype(&cJSON_Delete)>;

[[nodiscard]] bool owns(const KeyList keys, const std::string_view section) {
  return std::find(keys.begin(), keys.end(), section) != keys.end();
}

template <typename Section>
void reset_section(Section& section) {
  static_assert(std::is_trivially_destructible_v<Section>);
  std::construct_at(&section);
}

[[nodiscard]] bool parse_uart(const cJSON* const object, UartTelemetryConfiguration& uart,
                              ValidationFailure& failure) {
  constexpr std::string_view kName = "telemetry_transport.uart";
  return valid_object(object, schema::kUartTelemetryConfigurationKeys, kName, failure) &&
         read_integer(object, "port", uart.port, kName, failure) &&
         read_integer(object, "tx_pin", uart.tx_pin, kName, failure) &&
         read_integer(object, "rx_pin", uart.rx_pin, kName, failure) &&
         read_integer(object, "baud_rate", uart.baud_rate, kName, failure) &&
         read_boolean(object, "silence_esp_logs", uart.silence_esp_logs, kName, failure);
}

[[nodiscard]] bool parse_transport(const cJSON* const object,
                                   TelemetryTransportConfiguration& transport,
                                   ValidationFailure& failure) {
  constexpr std::string_view kName = "telemetry_transport";
  if (!valid_object(object, schema::kTelemetryTransportConfigurationKeys, kName, failure) ||
      !read_enum(object, "id", transport.id, telemetry_transport_id_from_name, kName, failure)) {
    return false;
  }
  const cJSON* const uart = member(object, "uart");
  return uart == nullptr || parse_uart(uart, transport.uart, failure);
}

[[nodiscard]] bool parse_screen(const cJSON* const object, DashboardConfiguration& dashboard,
                                const std::uint8_t screen_index, ValidationFailure& failure) {
  ScreenConfiguration& screen = dashboard.screens[screen_index];
  constexpr std::string_view kName = "screen";
  if (!valid_object(object, schema::kScreenConfigurationKeys, kName, failure) ||
      !read_text(object, "id", screen.id, kName, failure) ||
      !read_color(object, "background_color", screen.background_color, kName, failure) ||
      !read_boolean(object, "in_loop", screen.in_loop, kName, failure)) {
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
  if (count > static_cast<int>(screen.widgets.size())) {
    return reject(failure, ValidationError::out_of_range, kName, "widgets");
  }
  for (int index = 0; index < count; ++index) {
    if (!parse_widget(cJSON_GetArrayItem(widgets, index), dashboard,
                      ReferenceTable{screen.widgets, &screen.widget_count}, screen_index,
                      ParentRef{}, 0, failure)) {
      if (failure.widget_index < 0) {
        failure.widget_index = static_cast<std::int16_t>(index);
      }
      return false;
    }
  }
  return true;
}

[[nodiscard]] bool parse_dashboard(const cJSON* const object, DashboardConfiguration& dashboard,
                                   ValidationFailure& failure) {
  constexpr std::string_view kName = "dashboard";
  if (!valid_object(object, schema::kDashboardConfigurationKeys, kName, failure) ||
      !read_enum(object, "transition", dashboard.transition, screen_transition_from_name, kName,
                 failure) ||
      !read_enum(object, "smoothing", dashboard.smoothing, value_smoothing_from_name, kName,
                 failure)) {
    return false;
  }
  if (!parse_fields(object, dashboard.fields, dashboard.field_count, "dashboard.fields",
                    failure) ||
      !parse_label_sets(object, dashboard.label_sets, dashboard.label_set_count,
                        "dashboard.labels", failure) ||
      !read_array(object, "units", dashboard.unit_sets, dashboard.unit_set_count,
                  "dashboard.units", ValidationError::out_of_range, failure,
                  [&failure](const cJSON* const item, UnitSet& set) {
                    return parse_unit_set(item, set, failure);
                  },
                  "units")) {
    return false;
  }
  const cJSON* const controls = member(object, "controls");
  if (controls != nullptr && !parse_controls(controls, dashboard.controls, failure)) {
    return false;
  }
  const cJSON* const screens = member(object, "screens");
  if (screens == nullptr) {
    return parse_shared_layers(member(object, "shared_layers"), dashboard, failure);
  }
  if (!cJSON_IsArray(screens) ||
      cJSON_GetArraySize(screens) > static_cast<int>(dashboard.screens.size())) {
    return reject(failure, ValidationError::invalid_screen, kName, "screens");
  }
  const int count = cJSON_GetArraySize(screens);
  for (int index = 0; index < count; ++index) {
    if (!parse_screen(cJSON_GetArrayItem(screens, index), dashboard,
                      static_cast<std::uint8_t>(index), failure)) {
      failure.screen_index = static_cast<std::int16_t>(index);
      return false;
    }
  }
  dashboard.screen_count = static_cast<std::uint8_t>(count);
  return parse_shared_layers(member(object, "shared_layers"), dashboard, failure);
}

[[nodiscard]] ValidationFailure parse_root(const cJSON* const root, const KeyList keys,
                                           const ValidationContext& profile,
                                           ApplicationConfiguration& configuration,
                                           ValidationScratch& scratch) {
  ValidationFailure failure{};
  constexpr std::string_view kName = "configuration";
  if (!valid_object(root, keys, kName, failure)) {
    return failure;
  }

  const cJSON* const board = member(root, "board");
  if (!cJSON_IsString(board) || board->valuestring == nullptr ||
      !board_id_from_name(std::string_view{board->valuestring}, configuration.board.id)) {
    (void)reject(failure, ValidationError::invalid_board, kName, "board");
    return failure;
  }

  if (owns(keys, "hardware")) {
    reset_section(configuration.hardware);
    configuration.device_count = 0;
    for (const char* const key : {"hardware", "more_hardware"}) {
      const cJSON* const outputs = member(root, key);
      if (outputs != nullptr && !parse_hardware(outputs, configuration, failure)) {
        return failure;
      }
    }
  }

  if (owns(keys, "led_groups")) {
    reset_section(configuration.led_groups);
    configuration.led_group_count = 0;
    if (!parse_led_groups(root, configuration, failure)) {
      return failure;
    }
  }

  if (owns(keys, "led_profiles")) {
    reset_section(configuration.led_profiles);
    const cJSON* const profiles = member(root, "led_profiles");
    if (profiles != nullptr &&
        !parse_led_profiles(profiles, configuration.led_profiles, failure)) {
      return failure;
    }
  }

  if (owns(keys, "fields")) {
    reset_section(configuration.module_fields);
    configuration.module_field_count = 0;
    if (!parse_fields(root, configuration.module_fields, configuration.module_field_count,
                      "fields", failure)) {
      return failure;
    }
  }

  if (owns(keys, "labels")) {
    reset_section(configuration.module_label_sets);
    configuration.module_label_set_count = 0;
    if (!parse_label_sets(root, configuration.module_label_sets,
                          configuration.module_label_set_count, "labels", failure)) {
      return failure;
    }
  }

  if (owns(keys, "inputs")) {
    reset_section(configuration.inputs);
    read_inputs(member(root, "inputs"), configuration.inputs);
  }

  if (owns(keys, "telemetry_transport")) {
    reset_section(configuration.telemetry_transport);
    configuration.telemetry_transport_present = false;
    const cJSON* const transport = member(root, "telemetry_transport");
    if (transport != nullptr) {
      configuration.telemetry_transport_present = true;
      if (!parse_transport(transport, configuration.telemetry_transport, failure)) {
        return failure;
      }
    }
  }

  if (owns(keys, "dashboard")) {
    reset_section(configuration.dashboard);
    const cJSON* const dashboard = member(root, "dashboard");
    if (dashboard != nullptr && !parse_dashboard(dashboard, configuration.dashboard, failure)) {
      return failure;
    }
  }
  const ValidationFailure validated = validate_configuration(configuration, profile, scratch);
  if (validated.ok() && owns(keys, "dashboard") && profile.dashboard_colors != nullptr) {
    profile.dashboard_colors->apply(configuration);
  }
  return validated;
}

[[nodiscard]] ValidationFailure parse_payload(const std::span<const std::uint8_t> input,
                                              const std::size_t limit, const KeyList keys,
                                              const ValidationContext& profile,
                                              ApplicationConfiguration& configuration,
                                              ValidationScratch& scratch) {
  static_assert(CONFIG_CJSON_NESTING_LIMIT >= 32,
                "cJSON would refuse a legal dashboard before any rule sees it. The deepest "
                "document the contract allows nests about twenty objects, and cJSON_Parse "
                "returns null past its limit, which reports as malformed:path=configuration. "
                "Raise CONFIG_CJSON_NESTING_LIMIT in sdkconfig.defaults, then delete the "
                "board's sdkconfig.generated.* and reconfigure: ESP-IDF keeps the existing one.");
  ValidationFailure failure{};
  if (input.empty() || input.size() > limit || contains_null_escape(input)) {
    (void)reject(failure, ValidationError::malformed, "configuration");
    return failure;
  }
  json::install_json_allocator();
  const char* parse_end{};
  Json root(cJSON_ParseWithLengthOpts(reinterpret_cast<const char*>(input.data()), input.size(),
                                      &parse_end, false),
            &cJSON_Delete);
  const char* const input_end = reinterpret_cast<const char*>(input.data()) + input.size();
  while (root && parse_end < input_end && (*parse_end == ' ' || *parse_end == '\t')) {
    ++parse_end;
  }
  if (!root || parse_end != input_end) {
    (void)reject(failure, ValidationError::malformed, "configuration");
    return failure;
  }
  return parse_root(root.get(), keys, profile, configuration, scratch);
}

}

ValidationFailure parse_configuration_json(const ConfigurationDocument document,
                                           const std::span<const std::uint8_t> input,
                                           const ValidationContext& profile,
                                           ApplicationConfiguration& configuration,
                                           ValidationScratch& scratch) {
  return parse_payload(input, configuration_document_payload_size(document),
                       schema::document_keys(document), profile, configuration, scratch);
}

}
