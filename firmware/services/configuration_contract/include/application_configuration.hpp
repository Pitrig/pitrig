#pragma once

#include <array>
#include <cstddef>
#include <cstdint>
#include <string_view>

#include "application_configuration_generated.hpp"

namespace pitrig::configuration {

template <std::size_t Capacity>
[[nodiscard]] constexpr std::string_view text_view(const std::array<char, Capacity>& text) {
  std::size_t length{};
  while (length < text.size() && text[length] != '\0') {
    ++length;
  }
  return {text.data(), length};
}

[[nodiscard]] constexpr std::string_view value_binding_view(
    const std::array<char, kValueBindingCapacity>& binding) {
  return text_view(binding);
}

[[nodiscard]] constexpr int led_palette_digit(const char digit) {
  if (digit >= '0' && digit <= '9') {
    return digit - '0';
  }
  if (digit >= 'a' && digit <= 'f') {
    return digit - 'a' + 10;
  }
  if (digit >= 'A' && digit <= 'F') {
    return digit - 'A' + 10;
  }
  return -1;
}

[[nodiscard]] constexpr std::size_t led_device_lamps(const HardwareDeviceConfiguration& device) {
  return device.type == HardwareDeviceType::rgb_strip
             ? device.count
             : static_cast<std::size_t>(device.width) * device.height;
}

[[nodiscard]] constexpr bool led_effect_reads_value(const LedEffectType type) {
  return type == LedEffectType::steps || type == LedEffectType::gauge ||
         type == LedEffectType::sprite || type == LedEffectType::text;
}

[[nodiscard]] constexpr bool led_effect_draws_pixels(const LedEffectType type) {
  return type == LedEffectType::sprite || type == LedEffectType::text;
}

template <typename Predicate>
[[nodiscard]] bool any_widget_frame(const DashboardConfiguration& dashboard, Predicate&& matches) {
  for (const WidgetTypeTraits& traits : kWidgetTypeTraits) {
    const std::uint8_t count = traits.count(dashboard);
    for (std::uint8_t index = 0; index < count; ++index) {
      const WidgetFrame* const frame = traits.frame(dashboard, index);
      if (frame != nullptr && matches(*frame)) {
        return true;
      }
    }
  }
  return false;
}

template <typename Visitor>
void for_each_widget_frame(const DashboardConfiguration& dashboard, Visitor&& visit) {
  (void)any_widget_frame(dashboard, [&visit](const WidgetFrame& frame) {
    visit(frame);
    return false;
  });
}

template <typename Visitor>
void for_each_dashboard_source(const DashboardConfiguration& dashboard, Visitor&& visit) {
  for_each_widget_frame(dashboard, [&visit](const WidgetFrame& frame) {
    visit(frame.condition_source);
    visit(frame.title.source);
  });
  for (std::size_t index = 0; index < dashboard.text_widget_count; ++index) {
    const TextWidgetConfiguration& widget = dashboard.text_widgets[index];
    for (std::size_t source = 0; source < widget.source_count; ++source) {
      visit(widget.sources[source]);
    }
  }
  for (std::size_t index = 0; index < dashboard.bar_widget_count; ++index) {
    visit(dashboard.bar_widgets[index].source);
  }
  for (std::size_t index = 0; index < dashboard.arc_widget_count; ++index) {
    visit(dashboard.arc_widgets[index].source);
  }
  for (std::size_t index = 0; index < dashboard.indicator_widget_count; ++index) {
    visit(dashboard.indicator_widgets[index].source);
  }
  for (std::size_t index = 0; index < dashboard.graph_widget_count; ++index) {
    const GraphWidgetConfiguration& widget = dashboard.graph_widgets[index];
    visit(widget.source);
    for (std::size_t trace = 0; trace < widget.trace_count; ++trace) {
      visit(widget.traces[trace].source);
    }
  }
  for (std::size_t index = 0; index < dashboard.image_widget_count; ++index) {
    visit(dashboard.image_widgets[index].sprite_frame_source);
  }
  for (std::size_t index = 0; index < dashboard.slot_widget_count; ++index) {
    const SlotWidgetConfiguration& widget = dashboard.slot_widgets[index];
    for (std::size_t page = 0; page < widget.page_count; ++page) {
      visit(widget.pages[page].source);
    }
  }
}

struct DisplayValidationProfile {
  std::int32_t width{};
  std::int32_t height{};
  std::uint8_t panel_count{1};
};

inline constexpr std::size_t kMaximumBoardLedPins = 32;

struct LedValidationProfile {
  std::array<std::int8_t, kMaximumBoardLedPins> pins{};
  std::uint8_t pin_count{};
  std::uint8_t max_outputs{kMaximumHardwareDevices};

  [[nodiscard]] constexpr bool offers(const int pin) const {
    if (pin < 0) {
      return false;
    }
    for (std::uint8_t index = 0; index < pin_count; ++index) {
      if (pins[index] == static_cast<std::int8_t>(pin)) {
        return true;
      }
    }
    return false;
  }
};

class IDashboardColorMap {
 public:
  virtual ~IDashboardColorMap() = default;
  virtual void apply(ApplicationConfiguration& configuration) const = 0;
};

struct ValidationContext {
  BoardId board{BoardId::t_display_s3};
  DisplayValidationProfile display{};
  LedValidationProfile led{};
  int uart_tx_pin{};
  int uart_rx_pin{};
  std::uint8_t uart_port_count{3};
  bool uart_supported{};
  bool native_usb_cdc_supported{};
  TelemetryTransportId default_transport{TelemetryTransportId::native_usb_cdc};
  const IDashboardColorMap* dashboard_colors{};
};

}
