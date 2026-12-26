#include "boot_guard.hpp"
#include "configuration_control.hpp"
#include "control_protocol_generated.hpp"

namespace pitrig::configuration {

void ConfigurationControl::handle_get(const std::span<const std::uint8_t> argument) {
  ConfigurationDocument document{};
  std::span<const std::uint8_t> payload{};
  if (take_document(argument, false, document, payload)) {
    (void)send_payload(document, service_->current_payload(document));
  }
}

void ConfigurationControl::handle_stored(const std::span<const std::uint8_t> argument) {
  ConfigurationDocument document{};
  std::span<const std::uint8_t> payload{};
  if (!take_document(argument, false, document, payload)) {
    return;
  }
  const ConfigurationService::StoredPayload stored = service_->stored_payload(document);
  if (!stored.readable) {
    (void)send_text(PITRIG_CONTROL_PREFIX "ERR:storage\n");
    return;
  }
  (void)send_stored(document, stored);
}

void ConfigurationControl::handle_apply(const std::span<const std::uint8_t> argument) {
  ConfigurationDocument document{};
  std::span<const std::uint8_t> payload{};
  if (!take_document(argument, true, document, payload)) {
    return;
  }
  if (apply_handler_ == nullptr) {
    (void)send_text(PITRIG_CONTROL_PREFIX "ERR:unsupported\n");
    return;
  }
  const ValidationFailure failure = apply_handler_(document, payload, apply_context_);
  heap_walk_.reset();
  if (!failure.ok()) {
    (void)send_error(failure);
    return;
  }
  (void)send_document_reply(PITRIG_CONTROL_PREFIX "OK:APPLIED", document, nullptr);
}

void ConfigurationControl::handle_validate(const std::span<const std::uint8_t> argument) {
  ConfigurationDocument document{};
  std::span<const std::uint8_t> payload{};
  if (!take_document(argument, true, document, payload)) {
    return;
  }
  const ValidationFailure failure = service_->validate_payload(document, payload);
  if (!failure.ok()) {
    (void)send_error(failure);
    return;
  }
  (void)send_document_reply(PITRIG_CONTROL_PREFIX "OK:VALID", document, nullptr);
}

void ConfigurationControl::handle_set(const std::span<const std::uint8_t> argument) {
  ConfigurationDocument document{};
  std::span<const std::uint8_t> payload{};
  if (!take_document(argument, true, document, payload)) {
    return;
  }
  const ConfigurationService::SaveOutcome outcome = service_->save(document, payload);
  if (outcome.storage_failed) {
    (void)send_text(PITRIG_CONTROL_PREFIX "ERR:storage\n");
    return;
  }
  if (!outcome.failure.ok()) {
    (void)send_error(outcome.failure);
    return;
  }
  boot_guard::clear_failures();
  (void)send_document_reply(PITRIG_CONTROL_PREFIX "OK:SAVED", document,
                            configuration_document_reboot_required(document)
                                ? "reboot_required=1"
                                : "reboot_required=0");
}

void ConfigurationControl::handle_reset_all() {
  if (service_->reset()) {
    boot_guard::clear_failures();
    (void)send_text(PITRIG_CONTROL_PREFIX "OK:RESET:reboot_required=1\n");
  } else {
    (void)send_text(PITRIG_CONTROL_PREFIX "ERR:storage\n");
  }
}

void ConfigurationControl::handle_reset(const std::span<const std::uint8_t> argument) {
  ConfigurationDocument document{};
  std::span<const std::uint8_t> payload{};
  if (!take_document(argument, false, document, payload)) {
    return;
  }
  if (!service_->erase(document)) {
    (void)send_text(PITRIG_CONTROL_PREFIX "ERR:storage\n");
    return;
  }
  boot_guard::clear_failures();
  (void)send_document_reply(PITRIG_CONTROL_PREFIX "OK:RESET", document, "reboot_required=1");
}

void ConfigurationControl::handle_reboot() {
  store_brightness();
  (void)send_text(PITRIG_CONTROL_PREFIX "OK:REBOOTING\n");
  if (reboot_handler_ != nullptr) {
    reboot_handler_(reboot_context_);
  }
}

}
