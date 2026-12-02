#pragma once

#include <array>
#include <atomic>
#include <bitset>
#include <cstddef>
#include <cstdint>
#include <span>
#include <string_view>

#include "application_configuration.hpp"
#include "telemetry_state.hpp"
#include "telemetry_system_fields_generated.hpp"
#include "telemetry_types.hpp"

namespace pitrig::telemetry {

[[nodiscard]] constexpr bool wire_character(const char character) {
  return (character >= '0' && character <= '9') || (character >= 'a' && character <= 'z') ||
         (character >= 'A' && character <= 'Z');
}

[[nodiscard]] constexpr std::uint16_t wire_key(const std::string_view wire) {
  if (wire.empty() || wire.size() > 2 || !wire_character(wire[0]) ||
      (wire.size() == 2 && !wire_character(wire[1]))) {
    return 0;
  }
  const auto first = static_cast<std::uint16_t>(static_cast<unsigned char>(wire[0]));
  const auto second =
      wire.size() == 2 ? static_cast<std::uint16_t>(static_cast<unsigned char>(wire[1])) : 0U;
  return static_cast<std::uint16_t>((first << 8U) | second);
}

[[nodiscard]] constexpr ValueType field_value_type(const configuration::TelemetryFieldType type) {
  switch (type) {
    case configuration::TelemetryFieldType::float32:
      return ValueType::float32;
    case configuration::TelemetryFieldType::int32:
      return ValueType::int32;
    case configuration::TelemetryFieldType::uint32:
      return ValueType::uint32;
    case configuration::TelemetryFieldType::boolean:
      return ValueType::boolean;
    case configuration::TelemetryFieldType::text:
      return ValueType::text;
  }
  return ValueType::text;
}

[[nodiscard]] constexpr DerivedKind field_derived_kind(const configuration::DerivedFieldRule rule) {
  switch (rule) {
    case configuration::DerivedFieldRule::none:
      return DerivedKind::none;
    case configuration::DerivedFieldRule::bit:
      return DerivedKind::bit;
    case configuration::DerivedFieldRule::column:
      return DerivedKind::column;
  }
  return DerivedKind::none;
}

inline constexpr std::size_t kSystemFieldCount = system_fields::kFields.size();
inline constexpr std::uint8_t kSystemFieldGeneration = 1;

inline constexpr std::array<std::uint16_t, kSystemFieldCount> kSystemFieldKeys = [] {
  std::array<std::uint16_t, kSystemFieldCount> keys{};
  for (std::size_t index = 0; index < keys.size(); ++index) {
    keys[index] = wire_key(system_fields::kFields[index].wire);
  }
  return keys;
}();

[[nodiscard]] constexpr std::size_t system_field_index(const std::uint16_t key) {
  for (std::size_t index = 0; index < kSystemFieldKeys.size(); ++index) {
    if (kSystemFieldKeys[index] == key) {
      return index;
    }
  }
  return kSystemFieldCount;
}

[[nodiscard]] constexpr Handle system_field_handle(const std::size_t index) {
  return {
      .index = static_cast<std::uint16_t>(index),
      .type = system_fields::kFields[index].type,
      .generation = kSystemFieldGeneration,
  };
}

static_assert(kMaximumFields == configuration::kMaximumBoundFields + kSystemFieldCount);
static_assert(configuration::kMaximumDashboardFields + configuration::kMaximumModuleFields <=
              configuration::kMaximumBoundFields);

class ITelemetryRegistry {
 public:
  virtual ~ITelemetryRegistry() = default;

  [[nodiscard]] virtual Handle resolve(std::string_view wire) const = 0;
};

class TelemetryRegistry final : public ITelemetryRegistry {
  struct Entry {
    std::uint16_t key{};
    std::uint16_t source_key{};
    Handle handle{};
    DerivedKind derived{DerivedKind::none};
    std::uint8_t argument{};
  };

  struct Lookup {
    std::atomic<std::uint16_t> size{0};
    std::array<Entry, configuration::kMaximumBoundFields> entries{};
  };

  using SlotSet = std::bitset<kMaximumFields>;

 public:
  static constexpr std::size_t kStorageBytes = 2 * sizeof(Lookup) + alignof(Lookup);

  explicit TelemetryRegistry(TelemetryStateService& state) : state_(state) {}

  [[nodiscard]] bool attach(std::span<std::uint8_t> storage);
  [[nodiscard]] bool assign(const configuration::ApplicationConfiguration& configuration);
  [[nodiscard]] Handle resolve(std::string_view wire) const override;

 private:
  [[nodiscard]] static bool collect(Lookup& lookup,
                                    std::span<const configuration::TelemetryFieldEntry> table);
  [[nodiscard]] static const Entry* find(const Lookup& lookup, std::uint16_t key);
  static void keep(const Lookup& current, Lookup& next, SlotSet& used);
  void place(Lookup& next, SlotSet& used);
  [[nodiscard]] Handle published_handle(std::uint16_t key) const;

  TelemetryStateService& state_;
  std::span<Lookup> lookups_{};
  std::atomic<std::uint32_t> published_{0};
};

}
