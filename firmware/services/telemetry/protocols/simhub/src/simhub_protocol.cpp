#include "simhub_protocol.hpp"

#include <charconv>
#include <cstdint>
#include <string_view>
#include <system_error>

#include "number_transform.hpp"

namespace pitrig::protocols {
namespace {

template <typename Value>
[[nodiscard]] bool parse_integer(const std::span<const char> text, Value& value) {
  if (text.empty()) {
    return false;
  }
  const auto result = std::from_chars(text.data(), text.data() + text.size(), value);
  return result.ec == std::errc{} && result.ptr == text.data() + text.size();
}

[[nodiscard]] bool parse_float(const std::span<const char> text, float& value) {
  return transformers::number_transform::parse({text.data(), text.size()}, value);
}

[[nodiscard]] bool parse_boolean(const std::span<const char> text, bool& value) {
  const std::string_view source{text.data(), text.size()};
  if (source == "1" || source == "true" || source == "True" || source == "TRUE") {
    value = true;
    return true;
  }
  if (source == "0" || source == "false" || source == "False" || source == "FALSE") {
    value = false;
    return true;
  }
  return false;
}

}

void SimHubProtocol::consume_line(const std::span<const std::uint8_t> line,
                                  const telemetry::UpdateHandler handler, void* const context) {
  if (handler == nullptr || line.size() < 2 ||
      line.size() > telemetry::kMaximumTelemetryLineLength) {
    return;
  }
  const std::span<const char> text(reinterpret_cast<const char*>(line.data()), line.size());

  std::size_t separator{};
  if (text[1] == ';') {
    separator = 1;
  } else if (text.size() >= 3 && text[2] == ';') {
    separator = 2;
  } else {
    return;
  }

  telemetry::TelemetryUpdate update{
      .handle = registry_.resolve(std::string_view{text.data(), separator}),
  };
  if (!update.handle.valid()) {
    return;
  }

  const std::span<const char> value = text.subspan(separator + 1);
  if (value.empty()) {
    handler(update, context);
    return;
  }
  if (!telemetry::copy_text_value(update.value.source_text, value)) {
    return;
  }

  switch (update.handle.type) {
    case telemetry::ValueType::text:
      break;
    case telemetry::ValueType::uint32:
      if (!parse_integer(value, update.value.typed.uint32_value)) {
        return;
      }
      break;
    case telemetry::ValueType::int32:
      if (!parse_integer(value, update.value.typed.int32_value)) {
        return;
      }
      break;
    case telemetry::ValueType::float32:
      if (!parse_float(value, update.value.typed.float32_value)) {
        return;
      }
      break;
    case telemetry::ValueType::boolean:
      if (!parse_boolean(value, update.value.typed.boolean_value)) {
        return;
      }
      break;
  }

  update.available = true;
  handler(update, context);
}

}
