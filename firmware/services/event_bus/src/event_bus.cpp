#include "event_bus.hpp"

#include <mutex>

#include "freertos/FreeRTOS.h"
#include "freertos/task.h"

namespace pitrig::events {
namespace {

constexpr TickType_t kIdlePollTicks = 1;

}

Subscription EventBus::subscribe(const EventId id, const Handler handler, void* const context) {
  if (handler == nullptr) {
    return {};
  }

  const std::lock_guard lock(mutex_);
  for (std::size_t index = 0; index < slots_.size(); ++index) {
    Slot& slot = slots_[index];
    if (slot.active || slot.running.load(std::memory_order_acquire) != 0) {
      continue;
    }

    ++slot.generation;
    if (slot.generation == 0) {
      ++slot.generation;
    }
    slot.id = id;
    slot.handler = handler;
    slot.context = context;
    slot.active = true;
    return {
        .slot = static_cast<std::uint8_t>(index),
        .generation = slot.generation,
        .valid = true,
    };
  }

  return {};
}

void EventBus::unsubscribe(const Subscription subscription) {
  if (!subscription.valid || subscription.slot >= slots_.size()) {
    return;
  }

  Slot& slot = slots_[subscription.slot];
  {
    const std::lock_guard lock(mutex_);
    if (!slot.active || slot.generation != subscription.generation) {
      return;
    }
    slot.active = false;
    slot.handler = nullptr;
    slot.context = nullptr;
  }
  wait_until_idle(slot);
}

void EventBus::wait_until_idle(const Slot& slot) const {
  while (slot.running.load(std::memory_order_acquire) != 0) {
    vTaskDelay(kIdlePollTicks);
  }
}

void EventBus::publish(const Event& event) {
  struct Invocation {
    Handler handler{};
    void* context{};
    Slot* slot{};
  };
  std::array<Invocation, kMaximumSubscriptions> subscribers{};
  std::size_t subscriber_count = 0;

  {
    const std::lock_guard lock(mutex_);
    for (Slot& slot : slots_) {
      if (slot.active && slot.id == event.id) {
        slot.running.fetch_add(1, std::memory_order_relaxed);
        subscribers[subscriber_count++] = {
            .handler = slot.handler,
            .context = slot.context,
            .slot = &slot,
        };
      }
    }
  }

  for (std::size_t index = 0; index < subscriber_count; ++index) {
    const Invocation& subscriber = subscribers[index];
    subscriber.handler(event, subscriber.context);
    subscriber.slot->running.fetch_sub(1, std::memory_order_release);
  }
}

}
