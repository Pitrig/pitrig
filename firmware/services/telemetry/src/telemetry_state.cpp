#include "telemetry_state.hpp"

#include <atomic>
#include <cstdint>
#include <memory>
#include <mutex>

#include "esp_timer.h"
#include "pitrig_features.hpp"
#include "telemetry_derived.hpp"
#include "telemetry_seqlock.hpp"

namespace pitrig::telemetry {
namespace {

[[nodiscard]] bool same_value(const ValueType type, const Value& stored, const Value& incoming) {
  if (stored.source_text != incoming.source_text) {
    return false;
  }
  switch (type) {
    case ValueType::text:
      return true;
    case ValueType::uint32:
      return stored.typed.uint32_value == incoming.typed.uint32_value;
    case ValueType::int32:
      return stored.typed.int32_value == incoming.typed.int32_value;
    case ValueType::float32:
      return stored.typed.float32_value == incoming.typed.float32_value;
    case ValueType::boolean:
      return stored.typed.boolean_value == incoming.typed.boolean_value;
  }
  return false;
}

[[nodiscard]] bool owns(const StateSlot& slot, const Handle handle) {
  return slot.assigned && slot.generation == handle.generation &&
         slot.assignment.type == handle.type;
}

}

bool TelemetryStateService::attach(const std::span<std::uint8_t> storage) {
  const auto address = reinterpret_cast<std::uintptr_t>(storage.data());
  const std::uintptr_t aligned = (address + alignof(StateSlot) - 1) & ~(alignof(StateSlot) - 1);
  const std::size_t needed = sizeof(StateSlot) * kMaximumFields + (aligned - address);
  if (!slots_.empty() || storage.size() < needed) {
    return false;
  }
  auto* const slots = reinterpret_cast<StateSlot*>(aligned);
  for (std::size_t index = 0; index < kMaximumFields; ++index) {
    std::construct_at(slots + index);
  }
  slots_ = {slots, kMaximumFields};
  return true;
}

std::uint8_t TelemetryStateService::assign(const std::uint16_t index,
                                           const SlotAssignment& assignment) {
  const std::lock_guard lock(mutex_);
  if (index >= slots_.size()) {
    return 0;
  }
  StateSlot& slot = slots_[index];
  rewrite(slot, true, assignment);
  return slot.generation;
}

void TelemetryStateService::release(const std::uint16_t index) {
  const std::lock_guard lock(mutex_);
  if (index < slots_.size()) {
    rewrite(slots_[index], false, {});
  }
}

void TelemetryStateService::rewrite(StateSlot& slot, const bool assigned,
                                    const SlotAssignment& assignment) {
  const std::uint32_t sequence = slot.sequence.load(std::memory_order_relaxed);
  slot.sequence.store(sequence + 1, std::memory_order_relaxed);
  std::atomic_thread_fence(std::memory_order_seq_cst);
  slot.value = {};
  slot.available = false;
  slot.assigned = assigned;
  slot.assignment = assignment;
  ++slot.generation;
  slot.revision = ++revision_;
  std::atomic_thread_fence(std::memory_order_seq_cst);
  slot.sequence.store(sequence + 2, std::memory_order_release);
}

CommitResult TelemetryStateService::apply(const TelemetryUpdate& update) {
  const std::lock_guard lock(mutex_);
  const Handle handle = update.handle;
  if (!handle.valid() || handle.index >= slots_.size() || !owns(slots_[handle.index], handle) ||
      slots_[handle.index].assignment.derived != DerivedKind::none) {
    return {.handle = handle, .revision = revision_};
  }
  started_.store(true, std::memory_order_release);
  last_arrival_us_.store(esp_timer_get_time(), std::memory_order_relaxed);

  StateSlot& slot = slots_[handle.index];
  const bool changed = slot.available != update.available ||
                       (update.available && !same_value(handle.type, slot.value, update.value));
  if (!changed) {
    return {.handle = handle, .revision = revision_};
  }

  const std::uint32_t sequence = slot.sequence.load(std::memory_order_relaxed);
  slot.sequence.store(sequence + 1, std::memory_order_relaxed);
  std::atomic_thread_fence(std::memory_order_seq_cst);
  slot.available = update.available;
  if (update.available) {
    slot.value = update.value;
  }
  slot.revision = ++revision_;
#if PITRIG_DEBUG
  slot.last_change_us = esp_timer_get_time();
#endif
  std::atomic_thread_fence(std::memory_order_seq_cst);
  slot.sequence.store(sequence + 2, std::memory_order_release);
  return {
      .handle = handle,
      .revision = revision_,
      .state_changed = true,
  };
}

TelemetryRead TelemetryStateService::read_slot(const Handle handle,
                                               SlotAssignment& assignment) const {
  const StateSlot& slot = slots_[handle.index];
  return seqlock_read(slot.sequence, [&slot, handle, &assignment] {
    TelemetryRead result{.handle = handle};
    assignment = {};
    if (!owns(slot, handle)) {
      return result;
    }
    assignment = slot.assignment;
    result.value = slot.value;
    result.revision = slot.revision;
#if PITRIG_DEBUG
    result.last_change_us = slot.last_change_us;
#endif
    result.available = slot.available;
    return result;
  });
}

TelemetryRead TelemetryStateService::read(const Handle handle) const {
  if (!handle.valid() || handle.index >= slots_.size()) {
    return {.handle = handle};
  }
  SlotAssignment assignment{};
  const TelemetryRead stored = read_slot(handle, assignment);
  if (assignment.derived == DerivedKind::none) {
    return stored;
  }
  const Handle source = assignment.source;
  if (!source.valid() || source.index >= slots_.size()) {
    return {.handle = handle};
  }
  SlotAssignment source_assignment{};
  return derive(assignment, handle, read_slot(source, source_assignment));
}

bool TelemetryStateService::started() const { return started_.load(std::memory_order_acquire); }

std::int64_t TelemetryStateService::last_arrival_us() const {
  return last_arrival_us_.load(std::memory_order_relaxed);
}

}
