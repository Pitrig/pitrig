#pragma once

#include <array>
#include <atomic>
#include <cstddef>
#include <cstdint>
#include <optional>

#include "application_configuration.hpp"
#include "event_bus.hpp"
#include "led_control_events.hpp"
#include "led_geometry.hpp"
#include "led_output.hpp"
#include "telemetry_registry.hpp"
#include "telemetry_state.hpp"
#include "value_conditions.hpp"

namespace pitrig::rgb_leds {

inline constexpr std::size_t kMaximumOutputs = configuration::kMaximumHardwareDevices;
inline constexpr std::size_t kMaximumEffects = configuration::kMaximumLedEffects;

struct ActiveProfile;
struct EffectBinding;
struct EffectState;
struct LayerGroup;

class RgbLeds final {
 public:
  RgbLeds() = default;
  ~RgbLeds();
  RgbLeds(const RgbLeds&) = delete;
  RgbLeds& operator=(const RgbLeds&) = delete;

  [[nodiscard]] bool start(events::EventBus& event_bus,
                           const telemetry::ITelemetryRegistry& registry,
                           const telemetry::ITelemetryReader& reader,
                           const led::driver::Driver& driver,
                           const configuration::ApplicationConfiguration& configuration);
  void stop();
  void extinguish();

  [[nodiscard]] bool running() const { return running_.load(); }

 private:
  static void task_entry(void* context);
  static void on_led_control(const events::Event& event, void* context);

  [[nodiscard]] bool reserve_stores();
  [[nodiscard]] bool reserve_frames(const configuration::ApplicationConfiguration& configuration);
  void release_frames();
  void load_shared(const telemetry::ITelemetryRegistry& registry,
                   const configuration::ApplicationConfiguration& configuration);
  void bind_layers(std::size_t output, const telemetry::ITelemetryRegistry& registry);
  [[nodiscard]] bool reserve_task();
  [[nodiscard]] bool settle();
  void teardown();

  void run();
  void paint_frames();
  void render(std::uint64_t now_us);
  void refresh();
  void settle_transmissions();
  void darken_outputs();
  [[nodiscard]] bool any_refreshing() const;
  [[nodiscard]] bool paint_output(std::size_t output, std::uint64_t now_us);
  void paint_layer(std::size_t output, std::uint8_t index, std::uint64_t now_us);
  void paint_effect(std::size_t output, std::uint8_t index, std::uint64_t now_us);
  [[nodiscard]] bool flush_output(std::size_t output);
  [[nodiscard]] bool gate_matches(std::size_t output, std::size_t effect, std::uint64_t now_us);
  [[nodiscard]] bool match_gates(std::uint64_t now_us);
  void follow_profile();
  void settle_gates(std::uint64_t now_us);
  void light_layer(const configuration::LedEffect& effect, const EffectBinding& binding,
                   EffectState& state, std::uint64_t now_us) const;
  [[nodiscard]] std::uint8_t output_brightness(std::uint8_t configured) const;

  const telemetry::ITelemetryReader* reader_{};

  std::array<const configuration::HardwareDeviceConfiguration*, kMaximumOutputs> devices_{};
  std::array<led::Matrix, kMaximumOutputs> geometry_{};
  std::array<led::Output, kMaximumOutputs> outputs_{};
  std::array<std::uint8_t, kMaximumOutputs> quiet_frames_{};
  std::array<bool, kMaximumOutputs> in_flight_{};
  std::array<std::uint8_t, kMaximumOutputs> flushed_brightness_{};
  std::array<led::Trim, kMaximumOutputs> trims_{};
  std::array<bool, kMaximumOutputs> refreshing_{};
  configuration::HardwareDeviceConfiguration* device_store_{};
  configuration::FieldLabelSet* label_store_{};
  std::uint8_t label_count_{};
  LayerGroup* groups_{};
  std::uint8_t group_count_{};
  ActiveProfile* profile_{};
  telemetry::Handle profile_field_{};
  EffectBinding* bindings_{};
  EffectState* states_{};
  std::uint8_t output_count_{};
  std::uint8_t* working_{};
  std::uint8_t* shadow_{};
  std::uint8_t* residual_{};
  std::uint8_t* beneath_{};
  std::size_t working_bytes_{};
  std::size_t working_capacity_{};

  events::EventBus* event_bus_{};
  events::Subscription control_subscription_{};
  std::atomic<std::uint8_t> scale_percent_{100};
  std::atomic<bool> lit_{true};
  std::atomic<std::uint32_t> profile_steps_{0};
  std::atomic<bool> running_{};
  std::atomic<bool> extinguished_{};
  bool awake_{};
  void* task_memory_{};
  void* parked_{};
  void* task_{};
};

}
