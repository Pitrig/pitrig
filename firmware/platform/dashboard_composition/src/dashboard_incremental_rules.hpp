#pragma once

#include <algorithm>
#include <bitset>
#include <cstddef>
#include <cstdint>
#include <cstring>
#include <span>

#include "application_configuration.hpp"

namespace pitrig::dashboard_composition::incremental {

using ContainerSet = std::bitset<configuration::kMaximumShapeWidgets>;

[[nodiscard]] inline bool is_container(const configuration::WidgetType type) {
  return type == configuration::WidgetType::shape || type == configuration::WidgetType::slot;
}

[[nodiscard]] inline bool content_box_moved(const configuration::WidgetFrame& was,
                                            const configuration::WidgetFrame& now) {
  return was.border.width_px != now.border.width_px || was.padding.left != now.padding.left ||
         was.padding.top != now.padding.top || was.padding.right != now.padding.right ||
         was.padding.bottom != now.padding.bottom || was.placement.width != now.placement.width ||
         was.placement.height != now.placement.height;
}

[[nodiscard]] inline ContainerSet reshaped_containers(
    const configuration::DashboardConfiguration& before,
    const configuration::DashboardConfiguration& after) {
  ContainerSet reshaped{};
  const std::uint8_t common = std::min(before.shape_widget_count, after.shape_widget_count);
  for (std::uint8_t index = 0; index < common; ++index) {
    const configuration::WidgetFrame& was = before.shape_widgets[index].frame;
    const configuration::WidgetFrame& now = after.shape_widgets[index].frame;
    if (content_box_moved(was, now)) {
      reshaped.set(index);
    }
  }
  return reshaped;
}

[[nodiscard]] inline bool inside_reshaped_container(const configuration::WidgetFrame* const frame,
                                                    const ContainerSet& reshaped) {
  return frame != nullptr && frame->parent_kind == configuration::WidgetParentKind::shape &&
         frame->parent_index < reshaped.size() && reshaped.test(frame->parent_index);
}

[[nodiscard]] inline bool needs_update(const configuration::WidgetTypeTraits& traits,
                                       const configuration::DashboardConfiguration& before,
                                       const configuration::DashboardConfiguration& after,
                                       const std::uint8_t index, const std::uint8_t previous_count,
                                       const ContainerSet& reshaped) {
  if (index >= previous_count) {
    return true;
  }
  const std::span<const std::byte> left = traits.element_bytes(before, index);
  const std::span<const std::byte> right = traits.element_bytes(after, index);
  if (left.size() != right.size() || std::memcmp(left.data(), right.data(), left.size()) != 0) {
    return true;
  }
  return inside_reshaped_container(traits.frame(after, index), reshaped);
}

}
