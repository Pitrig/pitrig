#include "configuration_service.hpp"

#include <algorithm>
#include <cstring>
#include <new>
#include <utility>

#include "binary_codec.hpp"
#include "crc32.hpp"

namespace pitrig::configuration {

bool ConfigurationService::initialize(IConfigurationStorage& storage,
                                      const ValidationContext& validation_profile,
                                      const FactoryPayloads& factory_payloads,
                                      const std::span<std::uint8_t> record_buffer,
                                      const std::span<std::uint8_t> payload_buffer,
                                      const std::span<std::uint8_t> configuration_buffer,
                                      const StoredDocuments& apply_stored) {
  if (record_buffer.size() < kRecordBufferSize || payload_buffer.size() < kPayloadBufferSize ||
      configuration_buffer.size() < kConfigurationBufferSize) {
    return false;
  }
  active_ = new (configuration_buffer.data()) ApplicationConfiguration{};
  scratch_ = new (configuration_buffer.data() + sizeof(ApplicationConfiguration))
      ApplicationConfiguration{};
  validation_scratch_ = new (configuration_buffer.data() + 2 * sizeof(ApplicationConfiguration))
      ValidationScratch{};
  record_buffer_ = record_buffer.first(kRecordBufferSize);
  std::span<std::uint8_t> remaining = payload_buffer.first(kPayloadBufferSize);
  for (std::size_t index = 0; index < kConfigurationDocumentCount; ++index) {
    const std::size_t size = kConfigurationDocumentPayloadSizes[index];
    payloads_[index] = remaining.first(size);
    remaining = remaining.subspan(size);
  }
  payload_sizes_ = {};
  storage_ = &storage;
  factory_payloads_ = factory_payloads;
  validation_profile_ = validation_profile;
  status_ = {};

  *scratch_ = {};
  for (std::size_t index = 0; index < kConfigurationDocumentCount; ++index) {
    const auto document = static_cast<ConfigurationDocument>(index);
    const std::span<const std::uint8_t> payload = factory_payloads[index];
    if (payload.empty() || payload.size() > payloads_[index].size() ||
        !parse_configuration_json(document, payload, validation_profile_, *scratch_,
                                  *validation_scratch_).ok()) {
      return false;
    }
    remember_payload(document, payload);
  }
  promote_scratch();

  status_.storage_available = storage.initialize();
  if (!status_.storage_available) {
    return false;
  }
  load_settings();

  for (std::size_t index = 0; index < kConfigurationDocumentCount; ++index) {
    const auto document = static_cast<ConfigurationDocument>(index);
    copy_active_to_scratch();
    const LoadedRecord loaded = load_document(document, (*scratch_), apply_stored[index]);
    status_.documents[index] = loaded.status;
    if (!loaded.valid) {
      continue;
    }
    if (apply_stored[index]) {
      promote_scratch();
    }
    remember_payload(document, std::span<const std::uint8_t>(
                                   record_buffer_.data() + kRecordHeaderSize, loaded.payload_size));
  }
  return true;
}

std::span<const std::uint8_t> ConfigurationService::current_payload(
    const ConfigurationDocument document) const {
  const std::size_t index = index_of(document);
  if (index >= payloads_.size()) {
    return {};
  }
  return {payloads_[index].data(), payload_sizes_[index]};
}

ConfigurationService::StoredPayload ConfigurationService::stored_payload(
    const ConfigurationDocument document) {
  if (storage_ == nullptr || !status_.storage_available) {
    return {};
  }
  std::size_t size{};
  const StorageRead stored = storage_->read(document, record_buffer_, size);
  if (stored == StorageRead::absent || (stored == StorageRead::loaded && size == 0)) {
    return {.readable = true};
  }
  if (stored != StorageRead::loaded || size < kRecordHeaderSize) {
    return {};
  }
  const std::span<const std::uint8_t> record(record_buffer_.data(), size);
  const std::uint32_t payload_size = binary::read_u32_le(record, 8);
  if (binary::read_u32_le(record, 0) != kRecordMagic ||
      binary::read_u16_le(record, 4) != kRecordVersion || payload_size == 0 ||
      size != kRecordHeaderSize + payload_size) {
    return {};
  }
  const std::span<const std::uint8_t> payload = record.subspan(kRecordHeaderSize, payload_size);
  if (binary::crc32(payload) != binary::read_u32_le(record, 16)) {
    return {};
  }
  return {
      .payload = payload,
      .schema_version = binary::read_u16_le(record, 6),
      .present = true,
      .readable = true,
  };
}

ValidationFailure ConfigurationService::validate_payload(
    const ConfigurationDocument document, const std::span<const std::uint8_t> payload) {
  copy_active_to_scratch();
  return parse_configuration_json(document, payload, validation_profile_, *scratch_,
                                  *validation_scratch_);
}

ConfigurationService::SaveOutcome ConfigurationService::save(
    const ConfigurationDocument document, const std::span<const std::uint8_t> payload) {
  copy_active_to_scratch();
  const ValidationFailure parsed =
      parse_configuration_json(document, payload, validation_profile_, *scratch_,
                               *validation_scratch_);
  if (!parsed.ok()) {
    return {.failure = parsed};
  }
  if (storage_ == nullptr || !status_.storage_available) {
    return {.storage_failed = true};
  }
  const std::size_t index = index_of(document);
  const std::uint32_t generation = status_.documents[index].generation + 1U;
  std::size_t record_size{};
  if (!build_record(payload, generation, record_buffer_, record_size) ||
      !storage_->write(document,
                       std::span<const std::uint8_t>(record_buffer_.data(), record_size))) {
    return {.storage_failed = true};
  }

  copy_active_to_scratch();
  const LoadedRecord verified = load_document(document, (*scratch_));
  if (!verified.valid || verified.generation != generation) {
    return {.storage_failed = true};
  }
  status_.documents[index] = verified.status;
  remember_payload(document, std::span<const std::uint8_t>(
                                 record_buffer_.data() + kRecordHeaderSize, verified.payload_size));
  return {};
}

bool ConfigurationService::erase(const ConfigurationDocument document) {
  if (storage_ == nullptr || !status_.storage_available || !storage_->erase(document)) {
    return false;
  }
  const std::size_t index = index_of(document);
  status_.documents[index] = {};
  remember_payload(document, factory_payloads_[index]);
  return true;
}

bool ConfigurationService::reset() {
  const std::lock_guard<std::mutex> guard(settings_lock_);
  if (storage_ == nullptr || !status_.storage_available || !storage_->reset()) {
    return false;
  }
  for (std::size_t index = 0; index < kConfigurationDocumentCount; ++index) {
    status_.documents[index] = {};
    remember_payload(static_cast<ConfigurationDocument>(index), factory_payloads_[index]);
  }
  settings_ = {};
  settings_reset_ = true;
  return true;
}

DeviceSettings ConfigurationService::settings() const {
  const std::lock_guard<std::mutex> guard(settings_lock_);
  return settings_;
}

bool ConfigurationService::save_settings(const DeviceSettings& settings) {
  const std::lock_guard<std::mutex> guard(settings_lock_);
  if (settings_reset_ || storage_ == nullptr || !status_.storage_available) {
    return false;
  }
  const std::array<std::uint8_t, 2> record{kSettingsVersion, settings.display_brightness};
  if (!storage_->write_settings(record)) {
    return false;
  }
  settings_ = settings;
  return true;
}

void ConfigurationService::load_settings() {
  settings_ = {};
  std::array<std::uint8_t, 2> record{};
  std::size_t size{};
  if (storage_->read_settings(record, size) != StorageRead::loaded || size != record.size() ||
      record[0] != kSettingsVersion || record[1] < kMinimumDisplayBrightness ||
      record[1] > kMaximumDisplayBrightness) {
    return;
  }
  settings_.display_brightness = record[1];
}

ConfigurationService::LoadedRecord ConfigurationService::load_document(
    const ConfigurationDocument document, ApplicationConfiguration& configuration,
    const bool parse) {
  LoadedRecord loaded;
  loaded.status.outcome = DocumentOutcome::absent;
  if (storage_ == nullptr) {
    return loaded;
  }
  std::size_t size{};
  const StorageRead stored = storage_->read(document, record_buffer_, size);
  if (stored == StorageRead::absent || (stored == StorageRead::loaded && size == 0)) {
    return loaded;
  }
  loaded.status.outcome = DocumentOutcome::malformed_record;
  if (stored != StorageRead::loaded || size < kRecordHeaderSize) {
    return loaded;
  }
  const std::span<const std::uint8_t> record(record_buffer_.data(), size);
  const std::uint16_t schema_version = binary::read_u16_le(record, 6);
  const std::uint32_t payload_size = binary::read_u32_le(record, 8);
  if (binary::read_u32_le(record, 0) != kRecordMagic ||
      binary::read_u16_le(record, 4) != kRecordVersion || payload_size == 0 ||
      payload_size > configuration_document_payload_size(document) ||
      size != kRecordHeaderSize + payload_size) {
    return loaded;
  }
  if (!is_supported_configuration_schema(schema_version)) {
    loaded.status.outcome = DocumentOutcome::unsupported_schema;
    return loaded;
  }
  const std::span<const std::uint8_t> payload = record.subspan(kRecordHeaderSize, payload_size);
  if (binary::crc32(payload) != binary::read_u32_le(record, 16)) {
    loaded.status.outcome = DocumentOutcome::corrupt_payload;
    return loaded;
  }
  const ValidationFailure failure =
      parse ? parse_configuration_json(document, payload, validation_profile_, configuration,
                                       *validation_scratch_)
            : ValidationFailure{};
  if (!failure.ok()) {
    loaded.status.outcome = DocumentOutcome::rejected;
    loaded.status.failure = failure;
    return loaded;
  }
  loaded.generation = binary::read_u32_le(record, 12);
  loaded.payload_size = payload_size;
  loaded.valid = true;
  loaded.status.outcome = DocumentOutcome::valid;
  loaded.status.generation = loaded.generation;
  return loaded;
}

bool ConfigurationService::build_record(const std::span<const std::uint8_t> payload,
                                        const std::uint32_t generation,
                                        const std::span<std::uint8_t> output,
                                        std::size_t& size) const {
  if (payload.empty() || payload.size() > kMaximumPayloadSize ||
      output.size() < kRecordHeaderSize + payload.size()) {
    return false;
  }
  const std::size_t payload_size = payload.size();
  std::memmove(output.data() + kRecordHeaderSize, payload.data(), payload_size);
  const std::span<const std::uint8_t> stored = output.subspan(kRecordHeaderSize, payload_size);
  binary::write_u32_le(output, 0, kRecordMagic);
  binary::write_u16_le(output, 4, kRecordVersion);
  binary::write_u16_le(output, 6, kConfigurationSchemaVersion);
  binary::write_u32_le(output, 8, static_cast<std::uint32_t>(payload_size));
  binary::write_u32_le(output, 12, generation);
  binary::write_u32_le(output, 16, binary::crc32(stored));
  size = kRecordHeaderSize + payload_size;
  return true;
}

void ConfigurationService::remember_payload(const ConfigurationDocument document,
                                            const std::span<const std::uint8_t> payload) {
  const std::size_t index = index_of(document);
  std::copy(payload.begin(), payload.end(), payloads_[index].begin());
  payload_sizes_[index] = payload.size();
}

ValidationFailure ConfigurationService::stage(const ConfigurationDocument document,
                                              const std::span<const std::uint8_t> payload) {
  copy_active_to_scratch();
  return parse_configuration_json(document, payload, validation_profile_, *scratch_,
                                  *validation_scratch_);
}

void ConfigurationService::promote() { promote_scratch(); }

void ConfigurationService::revert() { promote_scratch(); }

void ConfigurationService::promote_scratch() { std::swap(active_, scratch_); }

void ConfigurationService::copy_active_to_scratch() { *scratch_ = *active_; }

}
