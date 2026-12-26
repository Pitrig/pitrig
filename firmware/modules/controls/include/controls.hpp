#pragma once

#include <atomic>
#include <cstdint>

#include "application_configuration.hpp"
#include "dashboard_target.hpp"
#include "event_bus.hpp"
#include "telemetry_registry.hpp"
#include "telemetry_state.hpp"

namespace pitrig::keys {
class Keys;
}

namespace pitrig::controls {

struct Binding;
struct Plan;
struct State;

struct SettingsPort {
  std::uint8_t (*display_percent)(void* context){};
  void (*store_display_percent)(std::uint8_t percent, void* context){};
  void* context{};
};

[[nodiscard]] bool used(const configuration::ApplicationConfiguration& configuration);

class Controls final {
 public:
  Controls() = default;
  ~Controls();
  Controls(const Controls&) = delete;
  Controls& operator=(const Controls&) = delete;

  [[nodiscard]] bool start(events::EventBus& event_bus,
                           const telemetry::ITelemetryRegistry& registry,
                           const telemetry::ITelemetryReader& reader,
                           const SettingsPort& settings, DashboardTarget* dashboard, const keys::Keys* keys,
                           const configuration::ApplicationConfiguration& configuration);
  void stop();

  [[nodiscard]] bool running() const { return running_.load(); }
  [[nodiscard]] bool plan_matches(const telemetry::ITelemetryRegistry& registry,
                                  const configuration::ApplicationConfiguration& configuration) const;

 private:
  static void task_entry(void* context);

  [[nodiscard]] bool reserve();
  [[nodiscard]] bool settle();
  void run();
  void follow_until_stopped();
  void tick(std::uint64_t now_us);
  void follow_buttons(std::uint64_t now_us);
  [[nodiscard]] std::uint32_t board_buttons() const;
  void press(const Binding& binding, std::uint64_t now_us, bool repeated);
  void release(const Binding& binding);
  void follow_switch();
  void follow_rules(std::uint64_t now_us);
  void leave_rule_screen();
  void rescue_rule_screen();
  [[nodiscard]] bool telemetry_idle(std::uint64_t now_us) const;
  void return_home(std::uint64_t now_us);
  void follow_session();
  void store_brightness(std::uint64_t now_us, bool force);
  void step_display(int delta, std::uint64_t now_us);
  void step_leds(int delta, bool toggle);
  void publish_leds(bool next_profile) const;
  bool show_screen(std::uint8_t screen);
  void move_to_screen(std::uint8_t screen);
  void step_screen(int delta, bool wrap);
  [[nodiscard]] bool rule_covers() const;
  [[nodiscard]] std::uint8_t chosen_screen() const;
  bool post(const DashboardCommand& command);
  [[nodiscard]] std::uint32_t read_unsigned(telemetry::Handle handle) const;
  [[nodiscard]] std::uint8_t active_screen() const;

  events::EventBus* event_bus_{};
  const telemetry::ITelemetryReader* reader_{};
  SettingsPort settings_{};
  DashboardTarget* dashboard_{};
  const keys::Keys* keys_{};
  Plan* plan_{};
  Plan* candidate_plan_{};
  State* state_{};
  std::uint8_t led_percent_{100};
  bool leds_lit_{true};
  std::atomic<bool> running_{};
  bool awake_{};
  void* task_memory_{};
  void* parked_{};
  void* task_{};
};

}
