#pragma once

#include <array>
#include <atomic>
#include <cstddef>
#include <cstdint>

#include "static_mutex.hpp"

namespace pitrig::events {

using EventId = std::uint32_t;

struct Event {
  EventId id{};
  const void* payload{};
  std::size_t payload_size{};
};

using Handler = void (*)(const Event& event, void* context);

struct Subscription {
  std::uint8_t slot{};
  std::uint32_t generation{};
  bool valid{};
};

class EventBus {
 public:
  static constexpr std::size_t kMaximumSubscriptions = 16;

  [[nodiscard]] Subscription subscribe(EventId id, Handler handler, void* context);
  void unsubscribe(Subscription subscription);
  void publish(const Event& event);

 private:
  struct Slot {
    EventId id{};
    Handler handler{};
    void* context{};
    std::uint32_t generation{};
    std::atomic<std::uint32_t> running{0};
    bool active{};
  };

  void wait_until_idle(const Slot& slot) const;

  std::array<Slot, kMaximumSubscriptions> slots_{};
  sync::StaticMutex mutex_;
};

}
