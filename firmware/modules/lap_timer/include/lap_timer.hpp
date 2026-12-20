#pragma once

#include <cstdint>

#include "event_bus.hpp"
#include "static_mutex.hpp"
#include "telemetry_state.hpp"
#include "telemetry_types.hpp"

namespace pitrig::lap_timer {

class LapTimer {
 public:
  struct Snapshot {
    std::uint32_t time_ms{};
    bool available{};
  };

  LapTimer() = default;
  ~LapTimer();

  LapTimer(const LapTimer&) = delete;
  LapTimer& operator=(const LapTimer&) = delete;
  LapTimer(LapTimer&&) = delete;
  LapTimer& operator=(LapTimer&&) = delete;

  [[nodiscard]] bool start(events::EventBus& event_bus,
                           const telemetry::ITelemetryReader& telemetry_reader,
                           telemetry::Handle telemetry_handle);
  void stop();

  [[nodiscard]] Snapshot snapshot();

 private:
  struct State {
    std::int64_t current_time_us{};
    std::int64_t pending_correction_us{};
    std::int64_t last_clock_us{};
    std::int64_t last_telemetry_clock_us{};
    std::int64_t telemetry_timeout_us{};
    std::uint32_t last_telemetry_ms{};
    bool initialized{};
  };

  static void on_telemetry_updated(const events::Event& event, void* context);

  void advance_to(std::int64_t now_us);
  void invalidate();
  void synchronize(std::uint32_t lap_time_ms, std::int64_t now_us);
  void update(std::uint32_t lap_time_ms);

  State state_{};
  sync::StaticMutex state_mutex_;
  const telemetry::ITelemetryReader* telemetry_reader_{};
  telemetry::Handle telemetry_handle_{};
  events::EventBus* event_bus_{};
  events::Subscription telemetry_subscription_{};
};

}
