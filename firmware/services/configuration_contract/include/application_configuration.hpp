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

inline constexpr std::size_t kMaximumSurfaces = kMaximumScreens + kMaximumSharedLayers;

[[nodiscard]] constexpr std::uint32_t color_rgb(const std::uint32_t color) {
  return color & 0x00FF'FFFFU;
}

[[nodiscard]] constexpr std::uint8_t color_alpha(const std::uint32_t color) {
  return static_cast<std::uint8_t>(0xFFU - (color >> 24U));
}

[[nodiscard]] constexpr std::uint32_t with_alpha(const std::uint32_t rgb, const std::uint8_t alpha) {
  return (static_cast<std::uint32_t>(0xFFU - alpha) << 24U) | color_rgb(rgb);
}

[[nodiscard]] constexpr std::uint8_t layer_surface(const std::size_t layer) {
  return static_cast<std::uint8_t>(kMaximumScreens + layer);
}

[[nodiscard]] constexpr bool is_layer_surface(const std::size_t surface) {
  return surface >= kMaximumScreens;
}

[[nodiscard]] constexpr std::string_view value_binding_view(
    const std::array<char, kValueBindingCapacity>& binding) {
  return text_view(binding);
}

[[nodiscard]] constexpr bool same_telemetry_field(const TelemetryFieldEntry& left,
                                                  const TelemetryFieldEntry& right) {
  return left.type == right.type && left.derived == right.derived &&
         left.argument == right.argument && text_view(left.source) == text_view(right.source);
}

template <typename Set, std::size_t Capacity>
[[nodiscard]] constexpr const Set* set_for_field(const std::array<Set, Capacity>& sets,
                                                 const std::uint8_t count,
                                                 const std::string_view field) {
  if (field.empty()) {
    return nullptr;
  }
  for (std::size_t index = 0; index < count && index < sets.size(); ++index) {
    if (text_view(sets[index].field) == field) {
      return &sets[index];
    }
  }
  return nullptr;
}

[[nodiscard]] constexpr const FieldLabel* label_for(const FieldLabelSet& set,
                                                    const std::int64_t code) {
  for (std::size_t index = 0; index < set.label_count && index < set.labels.size(); ++index) {
    if (set.labels[index].code == code) {
      return &set.labels[index];
    }
  }
  return nullptr;
}

[[nodiscard]] constexpr bool same_label_sets(const DashboardConfiguration& left,
                                             const DashboardConfiguration& right) {
  if (left.label_set_count != right.label_set_count) {
    return false;
  }
  for (std::size_t index = 0; index < left.label_set_count && index < left.label_sets.size();
       ++index) {
    const FieldLabelSet& one = left.label_sets[index];
    const FieldLabelSet& other = right.label_sets[index];
    if (text_view(one.field) != text_view(other.field) || one.label_count != other.label_count) {
      return false;
    }
    for (std::size_t label = 0; label < one.label_count && label < one.labels.size(); ++label) {
      if (one.labels[label].code != other.labels[label].code ||
          text_view(one.labels[label].text) != text_view(other.labels[label].text)) {
        return false;
      }
    }
  }
  return true;
}

[[nodiscard]] constexpr bool same_unit_sets(const DashboardConfiguration& left,
                                            const DashboardConfiguration& right) {
  if (left.unit_set_count != right.unit_set_count) {
    return false;
  }
  for (std::size_t index = 0; index < left.unit_set_count && index < left.unit_sets.size();
       ++index) {
    const UnitSet& one = left.unit_sets[index];
    const UnitSet& other = right.unit_sets[index];
    if (text_view(one.field) != text_view(other.field) || one.choice_count != other.choice_count) {
      return false;
    }
    for (std::size_t choice = 0; choice < one.choice_count && choice < one.choices.size();
         ++choice) {
      if (one.choices[choice].scale != other.choices[choice].scale ||
          one.choices[choice].offset != other.choices[choice].offset) {
        return false;
      }
    }
  }
  return true;
}

[[nodiscard]] constexpr const UnitChoice* choice_for(const UnitSet& set, const std::int64_t code) {
  return code >= 0 && code < set.choice_count && static_cast<std::size_t>(code) < set.choices.size()
             ? &set.choices[static_cast<std::size_t>(code)]
             : nullptr;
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
  std::uint8_t key_count{};
  const IDashboardColorMap* dashboard_colors{};
};

}
