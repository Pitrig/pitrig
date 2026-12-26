#include "rgb_leds.hpp"

#include <algorithm>
#include <span>
#include <string_view>

#include "esp_heap_caps.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "led_device.hpp"
#include "led_paint.hpp"
#include "led_profile.hpp"
#include "logger.hpp"
#include "pitrig_features.hpp"
#include "rgb_frames.hpp"

namespace pitrig::rgb_leds {
namespace {

[[nodiscard]] void* allocate(const std::size_t bytes) {
  void* memory = heap_caps_calloc(bytes, 1, MALLOC_CAP_SPIRAM | MALLOC_CAP_8BIT);
  if (memory == nullptr) {
    memory = heap_caps_calloc(bytes, 1, MALLOC_CAP_8BIT);
  }
  return memory;
}

[[nodiscard]] const configuration::LedSpriteConfiguration* sprite_of(
    const configuration::HardwareDeviceConfiguration& device, const std::string_view id) {
  for (std::uint8_t index = 0; index < device.sprite_count; ++index) {
    if (configuration::text_view(device.sprites[index].id) == id) {
      return &device.sprites[index];
    }
  }
  return nullptr;
}

[[nodiscard]] const configuration::FieldLabelSet* labels_of(
    const std::span<const configuration::FieldLabelSet> labels, const std::string_view field) {
  for (const configuration::FieldLabelSet& set : labels) {
    if (!field.empty() && configuration::text_view(set.field) == field) {
      return &set;
    }
  }
  return nullptr;
}

[[nodiscard]] const LayerGroup* group_of(const std::span<const LayerGroup> groups,
                                         const std::string_view id) {
  for (const LayerGroup& group : groups) {
    if (!id.empty() && configuration::text_view(group.settings.id) == id) {
      return &group;
    }
  }
  return nullptr;
}

}

RgbLeds::~RgbLeds() { stop(); }

bool RgbLeds::reserve_stores() {
  const std::size_t layers = kMaximumOutputs * kMaximumEffects;
  if (bindings_ == nullptr) {
    bindings_ = static_cast<EffectBinding*>(allocate(layers * sizeof(EffectBinding)));
  }
  if (states_ == nullptr) {
    states_ = static_cast<EffectState*>(allocate(layers * sizeof(EffectState)));
  }
  if (device_store_ == nullptr) {
    device_store_ = static_cast<configuration::HardwareDeviceConfiguration*>(
        allocate(kMaximumOutputs * sizeof(configuration::HardwareDeviceConfiguration)));
  }
  if (label_store_ == nullptr) {
    label_store_ = static_cast<configuration::FieldLabelSet*>(
        allocate(configuration::kMaximumModuleLabelSets * sizeof(configuration::FieldLabelSet)));
  }
  if (groups_ == nullptr) {
    groups_ = static_cast<LayerGroup*>(
        allocate(configuration::kMaximumLedGroups * sizeof(LayerGroup)));
  }
  if (profile_ == nullptr) {
    profile_ = static_cast<ActiveProfile*>(allocate(sizeof(ActiveProfile)));
  }
  if (bindings_ == nullptr || states_ == nullptr || device_store_ == nullptr ||
      label_store_ == nullptr || groups_ == nullptr || profile_ == nullptr) {
    log::error(kLedTag, "No memory for the LED layers");
    return false;
  }
  return true;
}

bool RgbLeds::reserve_frames(const configuration::ApplicationConfiguration& configuration) {
  working_bytes_ = 0;
  for (std::size_t index = 0; index < configuration.device_count; ++index) {
    working_bytes_ += led::working_bytes(lamps_of(configuration.hardware[index]));
  }
  if (working_bytes_ == 0) {
    return false;
  }
  if (working_bytes_ > working_capacity_) {
    release_frames();
    working_ = static_cast<std::uint8_t*>(allocate(working_bytes_));
    shadow_ = static_cast<std::uint8_t*>(allocate(working_bytes_));
    residual_ = static_cast<std::uint8_t*>(allocate(working_bytes_));
    beneath_ = static_cast<std::uint8_t*>(allocate(working_bytes_));
    working_capacity_ = working_bytes_;
  }
  if (working_ == nullptr || shadow_ == nullptr || residual_ == nullptr || beneath_ == nullptr) {
    log::error(kLedTag, "No memory for %u lamp frames", static_cast<unsigned>(working_bytes_));
    release_frames();
    return false;
  }
  std::fill_n(working_, working_bytes_, 0);
  std::fill_n(shadow_, working_bytes_, 0);
  std::fill_n(residual_, working_bytes_, 0);
  return true;
}

void RgbLeds::release_frames() {
  heap_caps_free(working_);
  heap_caps_free(shadow_);
  heap_caps_free(residual_);
  heap_caps_free(beneath_);
  working_ = nullptr;
  shadow_ = nullptr;
  residual_ = nullptr;
  beneath_ = nullptr;
  working_capacity_ = 0;
}

void RgbLeds::on_led_control(const events::Event& event, void* const context) {
  if (event.payload == nullptr || event.payload_size != sizeof(events::LedControl)) {
    return;
  }
  auto& module = *static_cast<RgbLeds*>(context);
  const auto& control = *static_cast<const events::LedControl*>(event.payload);
  module.scale_percent_.store(control.scale_percent);
  module.lit_.store(control.lit);
  if (control.next_profile) {
    module.profile_steps_.fetch_add(1U);
  }
}

void RgbLeds::load_shared(const telemetry::ITelemetryRegistry& registry,
                          const configuration::ApplicationConfiguration& configuration) {
  label_count_ = static_cast<std::uint8_t>(std::min<std::size_t>(
      configuration.module_label_set_count, configuration::kMaximumModuleLabelSets));
  std::copy_n(configuration.module_label_sets.begin(), label_count_, label_store_);
  group_count_ = static_cast<std::uint8_t>(
      std::min<std::size_t>(configuration.led_group_count, configuration::kMaximumLedGroups));
  for (std::size_t index = 0; index < group_count_; ++index) {
    const configuration::LedGroup& group = configuration.led_groups[index];
    groups_[index] = {
        .settings = group,
        .fields = fields_of(registry, std::span(group.conditions).first(group.condition_count))};
  }
  profile_->adopt(configuration.led_profiles);
  profile_field_ = registry.resolve(telemetry::system_fields::kInputLedProfile.wire);
}

void RgbLeds::bind_layers(const std::size_t output, const telemetry::ITelemetryRegistry& registry) {
  const configuration::HardwareDeviceConfiguration& device = *devices_[output];
  for (std::uint8_t index = 0; index < device.effect_count; ++index) {
    const configuration::LedEffect& layer = device.effects[index];
    const std::size_t slot = output * kMaximumEffects + index;
    states_[slot] = {};
    bindings_[slot] = {
        .value = registry.resolve(configuration::text_view(layer.source.binding)),
        .condition = registry.resolve(configuration::text_view(layer.condition_source.binding)),
        .sprite = layer.type == configuration::LedEffectType::sprite
                      ? sprite_of(device, configuration::text_view(layer.sprite))
                      : nullptr,
        .labels = labels_of({label_store_, label_count_},
                            configuration::text_view(layer.source.binding)),
        .group = group_of({groups_, group_count_}, configuration::text_view(layer.group)),
        .rules = fields_of(registry, std::span(layer.conditions).first(layer.condition_count)),
        .area = area_of(geometry_[output], layer),
    };
  }
}

bool RgbLeds::start(events::EventBus& event_bus, const telemetry::ITelemetryRegistry& registry,
                    const telemetry::ITelemetryReader& reader, const led::driver::Driver& driver,
                    const configuration::ApplicationConfiguration& configuration) {
  if (running_.load()) {
    return true;
  }
  if (!settle()) {
    return false;
  }
  teardown();
  std::size_t working_used = 0;
  if (!reserve_stores() || !reserve_frames(configuration) || !reserve_task()) {
    return false;
  }

  load_shared(registry, configuration);
  for (std::size_t index = 0; index < configuration.device_count; ++index) {
    device_store_[index] = configuration.hardware[index];
    const configuration::HardwareDeviceConfiguration& device = device_store_[index];

    const led::Matrix geometry = geometry_of(device);
    const std::size_t lamps = lamps_of(device);
    const led::driver::Chip chip = chip_of(device.chip);
    const std::size_t working_size = led::working_bytes(lamps);
    const led::driver::Configuration config{.pin = device.pin, .chip = chip, .lamps = lamps};
    const std::size_t slot = output_count_;
    if (lamps == 0 || working_used + working_size > working_bytes_ ||
        !outputs_[slot].open(driver, config, {working_ + working_used, working_size},
                             {shadow_ + working_used, working_size},
                             {residual_ + working_used, working_size})) {
      log::error(kLedTag, "Output on pin %d did not come up", device.pin);
      teardown();
      return false;
    }
    working_used += working_size;
    devices_[slot] = &device;
    geometry_[slot] = geometry;
    quiet_frames_[slot] = 0;
    in_flight_[slot] = false;
    flushed_brightness_[slot] = 0;
    refreshing_[slot] = false;
    bind_layers(slot, registry);
    ++output_count_;
  }

  if (output_count_ == 0) {
    return false;
  }

  reader_ = &reader;
  event_bus_ = &event_bus;
  control_subscription_ =
      event_bus.subscribe(events::kLedControlEvent, &RgbLeds::on_led_control, this);
  if (!control_subscription_.valid) {
    log::warn(kLedTag, "Buttons cannot dim the outputs");
  }
  awake_ = true;
  running_.store(true);
  xTaskNotifyGive(static_cast<TaskHandle_t>(task_));
  log::info(kLedTag, "%u output(s) lit", static_cast<unsigned>(output_count_));
  return true;
}

void RgbLeds::teardown() {
  if (event_bus_ != nullptr && control_subscription_.valid) {
    event_bus_->unsubscribe(control_subscription_);
  }
  control_subscription_ = {};
  event_bus_ = nullptr;
  for (std::size_t index = 0; index < output_count_; ++index) {
    outputs_[index].close();
  }
  output_count_ = 0;
  label_count_ = 0;
  group_count_ = 0;
  reader_ = nullptr;
}

}
