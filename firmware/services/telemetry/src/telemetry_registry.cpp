#include "telemetry_registry.hpp"

#include <algorithm>
#include <memory>

namespace pitrig::telemetry {

bool TelemetryRegistry::attach(const std::span<std::uint8_t> storage) {
  void* aligned = storage.data();
  std::size_t space = storage.size();
  if (!lookups_.empty() ||
      std::align(alignof(Lookup), 2 * sizeof(Lookup), aligned, space) == nullptr) {
    return false;
  }
  for (std::size_t index = 0; index < kSystemFieldCount; ++index) {
    const Handle handle = system_field_handle(index);
    if (state_.assign(handle.index, {.type = handle.type}) != handle.generation) {
      return false;
    }
  }
  auto* const lookups = static_cast<Lookup*>(aligned);
  std::construct_at(lookups);
  std::construct_at(lookups + 1);
  lookups_ = {lookups, 2};
  return true;
}

bool TelemetryRegistry::assign(const configuration::ApplicationConfiguration& configuration) {
  if (lookups_.size() != 2) {
    return false;
  }
  const std::uint32_t published = published_.load(std::memory_order_relaxed);
  const Lookup& current = lookups_[published & 1U];
  Lookup& next = lookups_[(published + 1U) & 1U];
  next.size.store(0, std::memory_order_relaxed);
  const configuration::DashboardConfiguration& dashboard = configuration.dashboard;
  if (!collect(next, std::span(dashboard.fields)
                         .first(std::min<std::size_t>(dashboard.field_count,
                                                      dashboard.fields.size()))) ||
      !collect(next, std::span(configuration.module_fields)
                         .first(std::min<std::size_t>(configuration.module_field_count,
                                                      configuration.module_fields.size())))) {
    return false;
  }
  const auto begin = next.entries.begin();
  auto end = begin + next.size.load(std::memory_order_relaxed);
  std::sort(begin, end, [](const Entry& left, const Entry& right) { return left.key < right.key; });
  end = std::unique(begin, end,
                    [](const Entry& left, const Entry& right) { return left.key == right.key; });
  next.size.store(static_cast<std::uint16_t>(end - begin), std::memory_order_relaxed);

  SlotSet used;
  keep(current, next, used);
  const std::size_t current_size = current.size.load(std::memory_order_relaxed);
  for (std::size_t index = 0; index < current_size; ++index) {
    const Handle handle = current.entries[index].handle;
    if (handle.valid() && handle.index < used.size() && !used.test(handle.index)) {
      state_.release(handle.index);
    }
  }
  place(next, used);
  published_.store(published + 1U, std::memory_order_release);
  return true;
}

Handle TelemetryRegistry::resolve(const std::string_view wire) const {
  const std::uint16_t key = wire_key(wire);
  if (key == 0) {
    return {};
  }
  const std::size_t system = system_field_index(key);
  return system < kSystemFieldCount ? system_field_handle(system) : published_handle(key);
}

bool TelemetryRegistry::collect(Lookup& lookup,
                                const std::span<const configuration::TelemetryFieldEntry> table) {
  for (const configuration::TelemetryFieldEntry& field : table) {
    const std::uint16_t key = wire_key(configuration::text_view(field.wire));
    if (key == 0 || system_field_index(key) < kSystemFieldCount) {
      continue;
    }
    const std::uint16_t size = lookup.size.load(std::memory_order_relaxed);
    if (size >= lookup.entries.size()) {
      return false;
    }
    const bool derived = field.derived != configuration::DerivedFieldRule::none;
    lookup.entries[size] = {
        .key = key,
        .source_key = derived ? wire_key(configuration::text_view(field.source)) : std::uint16_t{},
        .handle = {.type = field_value_type(field.type)},
        .derived = field_derived_kind(field.derived),
        .argument = field.argument,
    };
    lookup.size.store(static_cast<std::uint16_t>(size + 1U), std::memory_order_relaxed);
  }
  return true;
}

const TelemetryRegistry::Entry* TelemetryRegistry::find(const Lookup& lookup,
                                                        const std::uint16_t key) {
  const std::size_t size =
      std::min<std::size_t>(lookup.size.load(std::memory_order_relaxed), lookup.entries.size());
  const auto end = lookup.entries.begin() + static_cast<std::ptrdiff_t>(size);
  const auto entry = std::lower_bound(lookup.entries.begin(), end, key,
                                      [](const Entry& candidate, const std::uint16_t expected) {
                                        return candidate.key < expected;
                                      });
  return entry != end && entry->key == key ? &*entry : nullptr;
}

void TelemetryRegistry::keep(const Lookup& current, Lookup& next, SlotSet& used) {
  const std::size_t size = next.size.load(std::memory_order_relaxed);
  for (const bool derived_pass : {false, true}) {
    for (std::size_t index = 0; index < size; ++index) {
      Entry& entry = next.entries[index];
      if ((entry.derived != DerivedKind::none) != derived_pass) {
        continue;
      }
      const Entry* const previous = find(current, entry.key);
      if (previous == nullptr || !previous->handle.valid() ||
          previous->handle.type != entry.handle.type || previous->derived != entry.derived ||
          previous->argument != entry.argument || previous->source_key != entry.source_key) {
        continue;
      }
      if (derived_pass) {
        const Entry* const source = find(next, entry.source_key);
        if (source == nullptr || !source->handle.valid()) {
          continue;
        }
      }
      entry.handle = previous->handle;
      used.set(previous->handle.index);
    }
  }
}

void TelemetryRegistry::place(Lookup& next, SlotSet& used) {
  const std::size_t size = next.size.load(std::memory_order_relaxed);
  std::size_t free = kSystemFieldCount;
  for (const bool derived_pass : {false, true}) {
    for (std::size_t index = 0; index < size; ++index) {
      Entry& entry = next.entries[index];
      if ((entry.derived != DerivedKind::none) != derived_pass || entry.handle.valid()) {
        continue;
      }
      while (free < used.size() && used.test(free)) {
        ++free;
      }
      if (free >= used.size()) {
        return;
      }
      used.set(free);
      SlotAssignment assignment{
          .type = entry.handle.type,
          .derived = entry.derived,
          .argument = entry.argument,
      };
      if (const Entry* const source = find(next, entry.source_key); derived_pass && source) {
        assignment.source = source->handle;
      }
      entry.handle.index = static_cast<std::uint16_t>(free);
      entry.handle.generation = state_.assign(entry.handle.index, assignment);
    }
  }
}

Handle TelemetryRegistry::published_handle(const std::uint16_t key) const {
  if (lookups_.size() != 2) {
    return {};
  }
  for (;;) {
    const std::uint32_t published = published_.load(std::memory_order_acquire);
    const Entry* const entry = find(lookups_[published & 1U], key);
    const Handle handle = entry != nullptr ? entry->handle : Handle{};
    std::atomic_thread_fence(std::memory_order_acquire);
    if (published_.load(std::memory_order_relaxed) == published) {
      return handle;
    }
  }
}

}
