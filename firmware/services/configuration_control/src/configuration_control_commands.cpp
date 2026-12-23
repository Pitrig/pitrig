#include <algorithm>
#include <array>
#include <cstdio>
#include <cstring>
#include <string_view>

#include "configuration_control.hpp"
#include "control_protocol_generated.hpp"
#include "transport.hpp"

namespace pitrig::configuration {
namespace {

[[nodiscard]] bool starts_with(const std::span<const std::uint8_t> command,
                               const std::string_view word) {
  return command.size() >= word.size() && std::equal(word.begin(), word.end(), command.begin());
}

[[nodiscard]] bool is(const std::span<const std::uint8_t> command, const std::string_view word) {
  return command.size() == word.size() && starts_with(command, word);
}

[[nodiscard]] bool changes_the_device(const std::span<const std::uint8_t> command) {
  constexpr std::array<std::string_view, 5> kWriting{"APPLY:", "SET:", "RESET", "PANEL:",
                                                     "ROTATION:"};
  return std::any_of(kWriting.begin(), kWriting.end(),
                     [command](const std::string_view word) { return starts_with(command, word); });
}

[[nodiscard]] bool names(const std::span<const std::uint8_t> command, const std::string_view word) {
  return starts_with(command, word) &&
         (command.size() == word.size() || command[word.size()] == ':');
}

}

void ConfigurationControl::handle(const std::span<const std::uint8_t> line) {
  const std::span<const std::uint8_t> command = line.subspan(protocol::kControlPrefix.size());

  if (is(command, "INFO")) {
    send_info();
    return;
  }
  if (is(command, "DIAG")) {
    send_diagnostics();
    return;
  }

  constexpr std::string_view kOffer = "OFFER";

  const bool writing = changes_the_device(command);
  if ((writing || names(command, kOffer)) && !await_composition()) {
    (void)send_text(PITRIG_CONTROL_PREFIX "ERR:busy\n");
    return;
  }
  if (writing) {
    last_write_.store(xTaskGetTickCount(), std::memory_order_release);
    written_.store(true, std::memory_order_release);
  }

  constexpr std::string_view kGet = "GET:";
  constexpr std::string_view kStored = "STORED:";
  constexpr std::string_view kApply = "APPLY:";
  constexpr std::string_view kValidate = "VALIDATE:";
  constexpr std::string_view kSet = "SET:";
  constexpr std::string_view kResetOne = "RESET:";
  constexpr std::string_view kPanel = "PANEL";
  constexpr std::string_view kRotation = "ROTATION";

  if (starts_with(command, kGet)) {
    handle_get(command.subspan(kGet.size()));
  } else if (starts_with(command, kStored)) {
    handle_stored(command.subspan(kStored.size()));
  } else if (starts_with(command, kApply)) {
    handle_apply(command.subspan(kApply.size()));
  } else if (starts_with(command, kValidate)) {
    handle_validate(command.subspan(kValidate.size()));
  } else if (starts_with(command, kSet)) {
    handle_set(command.subspan(kSet.size()));
  } else if (is(command, "RESET")) {
    handle_reset_all();
  } else if (starts_with(command, kResetOne)) {
    handle_reset(command.subspan(kResetOne.size()));
  } else if (is(command, "REBOOT")) {
    handle_reboot();
  } else if (names(command, kPanel)) {
    handle_panel(command.subspan(kPanel.size()));
  } else if (names(command, kRotation)) {
    handle_rotation(command.subspan(kRotation.size()));
  } else if (names(command, kOffer)) {
    handle_offer(command.subspan(kOffer.size()));
  } else {
    (void)send_text(PITRIG_CONTROL_PREFIX "ERR:unknown_command\n");
  }
}

bool ConfigurationControl::take_document(const std::span<const std::uint8_t> argument,
                                         const bool expect_payload, ConfigurationDocument& document,
                                         std::span<const std::uint8_t>& payload) {
  const auto separator =
      std::find(argument.begin(), argument.end(), static_cast<std::uint8_t>(':'));
  const auto name_size = static_cast<std::size_t>(separator - argument.begin());
  if (expect_payload == (separator == argument.end())) {
    (void)send_text(PITRIG_CONTROL_PREFIX "ERR:unknown_document\n");
    return false;
  }
  const std::string_view name(reinterpret_cast<const char*>(argument.data()), name_size);
  if (!configuration_document_from_name(name, document)) {
    (void)send_text(PITRIG_CONTROL_PREFIX "ERR:unknown_document\n");
    return false;
  }
  payload = expect_payload ? argument.subspan(name_size + 1U) : std::span<const std::uint8_t>{};
  return true;
}

bool ConfigurationControl::write_reply(const std::span<const std::uint8_t> data) {
  transport::ITransport* const link = reply();
  return link != nullptr && link->write(data);
}

bool ConfigurationControl::write_text(transport::ITransport& link, const char* const text) {
  return link.write(std::span<const std::uint8_t>(reinterpret_cast<const std::uint8_t*>(text),
                                                  std::strlen(text)));
}

bool ConfigurationControl::send_text(const char* const text) {
  transport::ITransport* const link = reply();
  return link != nullptr && write_text(*link, text);
}

bool ConfigurationControl::send_error(const ValidationFailure& failure) {
  const std::string_view reason = validation_error_name(failure.error);
  const std::string_view path = text_view(failure.path);
  const int written = std::snprintf(
      reinterpret_cast<char*>(io_buffer_.data()), io_buffer_.size(),
      PITRIG_CONTROL_PREFIX "ERR:%.*s:screen=%d,widget=%d,path=%.*s\n",
      static_cast<int>(reason.size()), reason.data(), static_cast<int>(failure.screen_index),
      static_cast<int>(failure.widget_index), static_cast<int>(path.size()), path.data());
  return written > 0 && static_cast<std::size_t>(written) < io_buffer_.size() &&
         write_reply(std::span<const std::uint8_t>(io_buffer_.data(), written));
}

bool ConfigurationControl::send_document_reply(const char* const prefix,
                                               const ConfigurationDocument document,
                                               const char* const trailer) {
  const std::string_view name = configuration_document_name(document);
  const int written =
      std::snprintf(reinterpret_cast<char*>(io_buffer_.data()), io_buffer_.size(), "%s:%.*s%s%s\n",
                    prefix, static_cast<int>(name.size()), name.data(),
                    trailer == nullptr ? "" : ":", trailer == nullptr ? "" : trailer);
  return written > 0 && static_cast<std::size_t>(written) < io_buffer_.size() &&
         write_reply(std::span<const std::uint8_t>(io_buffer_.data(), written));
}

bool ConfigurationControl::send_stored(const ConfigurationDocument document,
                                       const ConfigurationService::StoredPayload& stored) {
  const std::string_view name = configuration_document_name(document);
  if (!stored.present) {
    return send_document_reply(PITRIG_CONTROL_PREFIX "OK:STORED", document, "absent");
  }
  std::array<char, 48> prefix{};
  const int written =
      std::snprintf(prefix.data(), prefix.size(), PITRIG_CONTROL_PREFIX "OK:STORED:%.*s:%u:",
                    static_cast<int>(name.size()), name.data(),
                    static_cast<unsigned>(stored.schema_version));
  if (written <= 0 || static_cast<std::size_t>(written) >= prefix.size() ||
      static_cast<std::size_t>(written) + stored.payload.size() + 1U > io_buffer_.size()) {
    return send_text(PITRIG_CONTROL_PREFIX "ERR:storage\n");
  }
  const auto prefix_size = static_cast<std::size_t>(written);
  std::memmove(io_buffer_.data() + prefix_size, stored.payload.data(), stored.payload.size());
  std::copy_n(prefix.data(), prefix_size, io_buffer_.data());
  io_buffer_[prefix_size + stored.payload.size()] = '\n';
  return write_reply(std::span<const std::uint8_t>(io_buffer_.data(),
                                                   prefix_size + stored.payload.size() + 1U));
}

bool ConfigurationControl::send_payload(const ConfigurationDocument document,
                                        const std::span<const std::uint8_t> payload) {
  constexpr std::string_view kPayloadPrefix = PITRIG_CONTROL_PREFIX "OK:CONFIG:";
  const std::string_view name = configuration_document_name(document);
  const std::size_t prefix_size = kPayloadPrefix.size() + name.size() + 1U;
  if (prefix_size + payload.size() + 1U > io_buffer_.size()) {
    return send_error({.error = ValidationError::malformed});
  }
  std::size_t position = 0;
  const auto append = [this, &position](const std::string_view text) {
    std::copy(text.begin(), text.end(), io_buffer_.begin() + position);
    position += text.size();
  };
  append(kPayloadPrefix);
  append(name);
  io_buffer_[position++] = ':';
  std::copy(payload.begin(), payload.end(), io_buffer_.begin() + position);
  position += payload.size();
  io_buffer_[position++] = '\n';
  return write_reply(std::span<const std::uint8_t>(io_buffer_.data(), position));
}

bool ConfigurationControl::wrote_within(const std::uint32_t ms) const {
  return written_.load(std::memory_order_acquire) &&
         xTaskGetTickCount() - last_write_.load(std::memory_order_acquire) <
             pdMS_TO_TICKS(ms);
}

}
