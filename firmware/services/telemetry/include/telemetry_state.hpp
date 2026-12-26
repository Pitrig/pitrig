#pragma once

#include <atomic>
#include <cstddef>
#include <cstdint>
#include <span>

#include "static_mutex.hpp"
#include "telemetry_types.hpp"

namespace pitrig::telemetry {

class ITelemetryReader {
 public:
  virtual ~ITelemetryReader() = default;
  [[nodiscard]] virtual TelemetryRead read(Handle handle) const = 0;
  [[nodiscard]] virtual bool started() const = 0;
  [[nodiscard]] virtual std::int64_t last_arrival_us() const = 0;
};

[[nodiscard]] inline bool silent_longer_than(const ITelemetryReader& reader,
                                             const std::uint64_t limit_us,
                                             const std::uint64_t now_us) {
  const std::int64_t arrival = reader.last_arrival_us();
  if (arrival <= 0) {
    return true;
  }
  const auto last = static_cast<std::uint64_t>(arrival);
  return now_us > last && now_us - last > limit_us;
}

struct StateSlot {
  std::atomic<std::uint32_t> sequence{0};
  Value value{};
  std::uint64_t revision{};
#if PITRIG_DEBUG
  std::int64_t last_change_us{};
#endif
  bool available{};
  bool assigned{};
  std::uint8_t generation{};
  SlotAssignment assignment{};
};

class TelemetryStateService final : public ITelemetryReader {
 public:
  static constexpr std::size_t kStorageBytes =
      sizeof(StateSlot) * kMaximumFields + alignof(StateSlot);

  [[nodiscard]] bool attach(std::span<std::uint8_t> storage);
  [[nodiscard]] std::uint8_t assign(std::uint16_t index, const SlotAssignment& assignment);
  void release(std::uint16_t index);
  [[nodiscard]] CommitResult apply(const TelemetryUpdate& update);
  [[nodiscard]] TelemetryRead read(Handle handle) const override;
  [[nodiscard]] bool started() const override;
  [[nodiscard]] std::int64_t last_arrival_us() const override;

 private:
  void rewrite(StateSlot& slot, bool assigned, const SlotAssignment& assignment);
  [[nodiscard]] TelemetryRead read_slot(Handle handle, SlotAssignment& assignment) const;

  sync::StaticMutex mutex_;
  std::span<StateSlot> slots_{};
  std::uint64_t revision_{};
  std::atomic<std::int64_t> last_arrival_us_{0};
  std::atomic<bool> started_{false};
};

}
