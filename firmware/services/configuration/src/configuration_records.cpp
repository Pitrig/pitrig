#include <cstring>

#include "binary_codec.hpp"
#include "configuration_service.hpp"
#include "crc32.hpp"

namespace pitrig::configuration {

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

}
