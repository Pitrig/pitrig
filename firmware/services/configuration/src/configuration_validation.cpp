#include <array>
#include <cstddef>
#include <span>
#include <string_view>

#include "configuration_json.hpp"
#include "image_asset_types.hpp"
#include "validation/control_rules.hpp"
#include "validation/document_rules.hpp"
#include "validation/field_rules.hpp"
#include "validation/hardware_rules.hpp"
#include "validation/layer_rules.hpp"
#include "validation/value_rules.hpp"
#include "validation/widget_validator.hpp"

namespace pitrig::configuration {

using validation::terminated;
using validation::Validator;

namespace {

[[nodiscard]] constexpr bool widget_pools_addressable() {
  for (const WidgetTypeTraits& traits : kWidgetTypeTraits) {
    if (traits.capacity > 255) {
      return false;
    }
  }
  return true;
}

[[nodiscard]] bool widget_counts_within_capacity(const DashboardConfiguration& dashboard) {
  for (const WidgetTypeTraits& traits : kWidgetTypeTraits) {
    if (traits.count(dashboard) > traits.capacity) {
      return false;
    }
  }
  return true;
}

[[nodiscard]] std::size_t total_widget_count(const DashboardConfiguration& dashboard) {
  std::size_t total{};
  for (const WidgetTypeTraits& traits : kWidgetTypeTraits) {
    total += traits.count(dashboard);
  }
  return total;
}

}

ValidationFailure validate_configuration(const ApplicationConfiguration& configuration,
                                         const ValidationContext& profile,
                                         ValidationScratch& scratch) {
  ValidationFailure failure{};

  if (static_cast<std::size_t>(configuration.board.id) >= kBoardIdNames.size()) {
    (void)reject(failure, ValidationError::invalid_board, "board");
    return failure;
  }
  if (configuration.board.id != profile.board) {
    (void)reject(failure, ValidationError::board_mismatch, "board");
    return failure;
  }
  if (profile.display.width < 0 || profile.display.height < 0) {
    (void)reject(failure, ValidationError::invalid_board, "board");
    return failure;
  }
  if (!validation::validate_hardware(configuration, profile, failure) ||
      !validation::validate_led_groups(configuration, failure) ||
      !validation::validate_led_profiles(configuration, failure)) {
    return failure;
  }
  if (!validation::validate_transport(configuration, profile, failure)) {
    return failure;
  }
  if (!validation::validate_fields(configuration, failure) ||
      !validation::validate_module_bindings(configuration, failure)) {
    return failure;
  }
  if (!validation::validate_controls(configuration.dashboard, failure)) {
    return failure;
  }
  const bool has_display = profile.display.width > 0 && profile.display.height > 0;
  if (!has_display) {
    if (configuration.dashboard.screen_count != 0 ||
        configuration.dashboard.shared_layer_count != 0) {
      (void)reject(failure, ValidationError::invalid_dashboard, "dashboard");
    }
    return failure;
  }

  const DashboardConfiguration& dashboard = configuration.dashboard;
  if (dashboard.screen_count > dashboard.screens.size()) {
    (void)reject(failure, ValidationError::invalid_screen, "dashboard.screens");
    return failure;
  }
  if (!widget_counts_within_capacity(dashboard)) {
    (void)reject(failure, ValidationError::invalid_dashboard, "dashboard");
    return failure;
  }

  static_assert(widget_pools_addressable());
  static_assert(kMaximumSlotWidgets * kMaximumSlotPages <= 255);

  static_assert(kMaximumWidgetsPerScreen <= 255);
  static_assert(kImageIdCapacity == image_assets::kImageIdCapacity);

  Validator validator(profile, validation::dashboard_fields(dashboard), failure);
  std::size_t lap_timer_modifier_count{};
  std::size_t referenced_widgets{};
  std::size_t action_count{};

  for (std::size_t screen_index = 0; screen_index < dashboard.screen_count; ++screen_index) {
    const ScreenConfiguration& screen = dashboard.screens[screen_index];
    if (!terminated(screen.id)) {
      (void)reject(failure, ValidationError::invalid_screen, "id");
      failure.screen_index = static_cast<std::int16_t>(screen_index);
      return failure;
    }
    if (screen_index == 0 && !screen.in_loop) {
      (void)reject(failure, ValidationError::invalid_screen, "in_loop");
      failure.screen_index = 0;
      return failure;
    }
    if (screen.widget_count > screen.widgets.size()) {
      (void)reject(failure, ValidationError::invalid_screen, "widgets");
      failure.screen_index = static_cast<std::int16_t>(screen_index);
      return failure;
    }
    referenced_widgets += screen.widget_count;
    validator.set_parent_origin(0, 0);
    if (!validation::validate_references(dashboard, screen.widgets, screen.widget_count,
                                         screen_index, WidgetParentKind::screen, 0, validator,
                                         action_count, failure)) {
      failure.screen_index = static_cast<std::int16_t>(screen_index);
      return failure;
    }
  }

  if (!validation::validate_shared_layers(dashboard, profile.display, validator,
                                          referenced_widgets, action_count, failure)) {
    return failure;
  }

  constexpr std::size_t kPageTableSize = ValidationScratch::kPageTableSize;
  auto& page_origin_x = scratch.page_origin_x;
  auto& page_origin_y = scratch.page_origin_y;
  page_origin_x.fill(0);
  page_origin_y.fill(0);
  for (std::size_t index = 0; index < dashboard.slot_widget_count; ++index) {
    const SlotWidgetConfiguration& slot = dashboard.slot_widgets[index];
    for (std::size_t page = 0; page < slot.page_count; ++page) {
      const std::size_t flat = index * kMaximumSlotPages + page;
      page_origin_x[flat] = slot.frame.placement.x;
      page_origin_y[flat] = slot.frame.placement.y;
    }
  }

  auto& origin_x = scratch.origin_x;
  auto& origin_y = scratch.origin_y;
  origin_x.fill(0);
  origin_y.fill(0);
  for (std::size_t index = 0; index < dashboard.shape_widget_count; ++index) {
    const WidgetFrame& frame = dashboard.shape_widgets[index].frame;
    switch (frame.parent_kind) {
      case WidgetParentKind::screen:
        continue;
      case WidgetParentKind::shape:
        if (frame.parent_index >= index) {
          (void)reject(failure, ValidationError::invalid_widget, "widgets");
          return failure;
        }
        origin_x[index] = origin_x[frame.parent_index] +
                          dashboard.shape_widgets[frame.parent_index].frame.placement.x;
        origin_y[index] = origin_y[frame.parent_index] +
                          dashboard.shape_widgets[frame.parent_index].frame.placement.y;
        break;
      case WidgetParentKind::slot_page:
        if (frame.parent_index >= kPageTableSize) {
          (void)reject(failure, ValidationError::invalid_widget, "widgets");
          return failure;
        }
        origin_x[index] = page_origin_x[frame.parent_index];
        origin_y[index] = page_origin_y[frame.parent_index];
        break;
    }
  }

  for (std::size_t index = 0; index < dashboard.shape_widget_count; ++index) {
    const ShapeWidgetConfiguration& shape = dashboard.shape_widgets[index];
    if (shape.widget_count == 0) {
      continue;
    }
    referenced_widgets += shape.widget_count;
    validator.set_parent_origin(origin_x[index] + shape.frame.placement.x,
                                origin_y[index] + shape.frame.placement.y);
    if (!validation::validate_references(dashboard, shape.widgets, shape.widget_count,
                                         shape.frame.screen_index, WidgetParentKind::shape,
                                         static_cast<std::uint8_t>(index), validator, action_count,
                                         failure)) {
      failure.screen_index = static_cast<std::int16_t>(shape.frame.screen_index);
      return failure;
    }
  }

  for (std::size_t index = 0; index < dashboard.slot_widget_count; ++index) {
    const SlotWidgetConfiguration& slot = dashboard.slot_widgets[index];
    for (std::size_t page = 0; page < slot.page_count; ++page) {
      const SlotPageConfiguration& config = slot.pages[page];
      if (config.widget_count == 0) {
        continue;
      }
      const std::size_t flat = index * kMaximumSlotPages + page;
      referenced_widgets += config.widget_count;
      validator.set_parent_origin(page_origin_x[flat], page_origin_y[flat]);
      if (!validation::validate_references(dashboard, config.widgets, config.widget_count,
                                           slot.frame.screen_index, WidgetParentKind::slot_page,
                                           static_cast<std::uint8_t>(flat), validator, action_count,
                                           failure)) {
        failure.screen_index = static_cast<std::int16_t>(slot.frame.screen_index);
        return failure;
      }
    }
  }
  validator.set_parent_origin(0, 0);

  for_each_dashboard_source(dashboard, [&lap_timer_modifier_count](const auto& value) {
    for (std::size_t modifier = 0; modifier < value.modifier_count; ++modifier) {
      if (value.modifiers[modifier].type == ValueModifierType::lap_timer) {
        ++lap_timer_modifier_count;
      }
    }
  });

  if (referenced_widgets != total_widget_count(dashboard)) {
    (void)reject(failure, ValidationError::invalid_dashboard, "dashboard");
    return failure;
  }

  if (action_count > kMaximumActions) {
    (void)reject(failure, ValidationError::invalid_widget, "action");
    return failure;
  }

  if (lap_timer_modifier_count > 1) {
    (void)reject(failure, ValidationError::invalid_widget, "modifiers");
    return failure;
  }
  if (!validation::unique_identifiers(dashboard, failure)) {
    return failure;
  }
  if (!validation::within_family_budget(configuration)) {
    (void)reject(failure, ValidationError::invalid_widget, "font");
    return failure;
  }
  return failure;
}

}
