#include "telemetry_derived.hpp"

#include <algorithm>
#include <charconv>
#include <string_view>

namespace pitrig::telemetry {
namespace {

constexpr char kSeparator = '|';

[[nodiscard]] std::string_view text_of(const TextValue& text) {
  const auto end = std::find(text.begin(), text.end(), '\0');
  return {text.data(), static_cast<std::size_t>(end - text.begin())};
}

[[nodiscard]] std::string_view column_of(std::string_view row, std::uint8_t column) {
  for (std::uint8_t skipped = 0; skipped < column; ++skipped) {
    const std::size_t next = row.find(kSeparator);
    if (next == std::string_view::npos) {
      return {};
    }
    row.remove_prefix(next + 1);
  }
  return row.substr(0, row.find(kSeparator));
}

void write_text(TextValue& destination, const std::string_view text) {
  destination.fill('\0');
  std::copy_n(text.begin(), std::min(text.size(), destination.size() - 1), destination.begin());
}

void derive_bit(const SlotAssignment& assignment, const TelemetryRead& source,
                TelemetryRead& result) {
  const bool set = ((source.value.typed.uint32_value >> (assignment.argument - 1U)) & 1U) != 0;
  result.value.typed.boolean_value = set;
  write_text(result.value.source_text, set ? "1" : "0");
}

[[nodiscard]] bool derive_column(const SlotAssignment& assignment, const TelemetryRead& source,
                                 TelemetryRead& result) {
  const std::string_view column = column_of(text_of(source.value.source_text), assignment.argument);
  if (column.empty()) {
    return false;
  }
  write_text(result.value.source_text, column);
  if (assignment.type == ValueType::uint32) {
    return std::from_chars(column.data(), column.data() + column.size(),
                           result.value.typed.uint32_value)
               .ec == std::errc{};
  }
  if (assignment.type == ValueType::int32) {
    return std::from_chars(column.data(), column.data() + column.size(),
                           result.value.typed.int32_value)
               .ec == std::errc{};
  }
  return true;
}

}

TelemetryRead derive(const SlotAssignment& assignment, const Handle handle,
                     const TelemetryRead& source) {
  TelemetryRead result{.handle = handle, .revision = source.revision};
  if (!source.available) {
    return result;
  }
  if (assignment.derived == DerivedKind::bit) {
    derive_bit(assignment, source, result);
    result.available = true;
  } else {
    result.available = derive_column(assignment, source, result);
  }
  return result;
}

}
