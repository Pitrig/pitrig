#include <algorithm>
#include <cstdint>
#include <string_view>

#include "binary_codec.hpp"
#include "crc32.hpp"
#include "font_asset_service.hpp"

namespace pitrig::font_assets {
namespace {

constexpr std::size_t kEntryFamilyOffset = 0;
constexpr std::size_t kEntryReservedOffset = 32;
constexpr std::size_t kEntryDataOffset = 36;
constexpr std::size_t kEntryLengthOffset = 40;
constexpr std::size_t kEntryCrcOffset = 44;
constexpr std::size_t kMinimumFaceSize = 128;
constexpr std::size_t kCollectionFirstFontOffset = 12;
constexpr std::size_t kTableDirectoryHeaderSize = 12;
constexpr std::size_t kTableCountOffset = 4;
constexpr std::size_t kTableRecordSize = 16;
constexpr std::size_t kTableDataOffset = 8;
constexpr std::size_t kTableLengthOffset = 12;
constexpr std::uint32_t kSfntVersion1 = 0x0001'0000U;
constexpr std::uint32_t kSfntOpenType = 0x4F54'544FU;
constexpr std::uint32_t kSfntTrue = 0x7472'7565U;
constexpr std::uint32_t kSfntCollection = 0x7474'6366U;

[[nodiscard]] std::uint32_t read_u16_be(const std::span<const std::uint8_t> input,
                                        const std::size_t offset) {
  return (static_cast<std::uint32_t>(input[offset]) << 8U) | input[offset + 1];
}

[[nodiscard]] std::uint32_t read_u32_be(const std::span<const std::uint8_t> input,
                                        const std::size_t offset) {
  return (read_u16_be(input, offset) << 16U) | read_u16_be(input, offset + 2);
}

[[nodiscard]] bool tables_within_face(const std::span<const std::uint8_t> bytes,
                                      const std::size_t directory) {
  if (directory > bytes.size() || bytes.size() - directory < kTableDirectoryHeaderSize) {
    return false;
  }
  const std::size_t records = directory + kTableDirectoryHeaderSize;
  const std::size_t table_count = read_u16_be(bytes, directory + kTableCountOffset);
  if ((bytes.size() - records) / kTableRecordSize < table_count) {
    return false;
  }
  for (std::size_t index = 0; index < table_count; ++index) {
    const std::size_t record = records + index * kTableRecordSize;
    const std::size_t offset = read_u32_be(bytes, record + kTableDataOffset);
    const std::size_t length = read_u32_be(bytes, record + kTableLengthOffset);
    if (offset > bytes.size() || length > bytes.size() - offset) {
      return false;
    }
  }
  return true;
}

[[nodiscard]] bool signed_face(const std::span<const std::uint8_t> bytes) {
  if (bytes.size() < kMinimumFaceSize) {
    return false;
  }
  const std::uint32_t signature = read_u32_be(bytes, 0);
  return signature == kSfntVersion1 || signature == kSfntOpenType || signature == kSfntTrue ||
         signature == kSfntCollection;
}

[[nodiscard]] bool complete_face(const std::span<const std::uint8_t> bytes) {
  const bool collection = read_u32_be(bytes, 0) == kSfntCollection;
  return tables_within_face(bytes,
                            collection ? read_u32_be(bytes, kCollectionFirstFontOffset) : 0);
}

}

bool Service::validate_package(const std::span<const std::uint8_t> storage_bytes,
                               const std::span<const std::uint8_t> header_override,
                               ParsedPackage& parsed) const {
  parsed = {};
  constexpr asset_package::Format kFormat{
      .magic = 0x4146'4353U,
      .version = kFormatVersion,
      .minimum_version = kFormatVersion,
      .manifest_entry_size = kManifestEntrySize,
      .maximum_entries = kMaximumFamilies,
      .data_offset = kAssetDataOffset,
      .storage_size = kStorageSize,
  };
  asset_package::Header header{};
  if (!asset_package::validate_header(kFormat, storage_bytes, header_override, header)) {
    return false;
  }
  const bool committing = !header_override.empty();
  const std::uint16_t entry_count = header.entry_count;
  const std::uint32_t payload_size = header.payload_size;
  const std::span<const std::uint8_t> manifest = header.manifest;
  parsed.family_count = entry_count;
  parsed.package_size = payload_size;
  parsed.payload_crc = header.payload_crc;
  for (std::size_t index = 0; index < entry_count; ++index) {
    const auto entry = manifest.subspan(index * kManifestEntrySize, kManifestEntrySize);
    FamilyAsset& asset = parsed.families[index];
    std::copy_n(entry.begin() + kEntryFamilyOffset, asset.family.size(), asset.family.begin());
    const std::uint32_t offset = binary::read_u32_le(entry, kEntryDataOffset);
    const std::uint32_t length = binary::read_u32_le(entry, kEntryLengthOffset);
    if (!valid_family_id(asset.family) || binary::read_u32_le(entry, kEntryReservedOffset) != 0 ||
        !asset_package::entry_in_payload(offset, length, payload_size, kAssetDataOffset,
                                         kFaceAlignment)) {
      return false;
    }
    asset.bytes = storage_bytes.subspan(offset, length);
    if (!signed_face(asset.bytes) || (committing && !complete_face(asset.bytes)) ||
        binary::read_u32_le(entry, kEntryCrcOffset) != binary::crc32(asset.bytes)) {
      return false;
    }
    if (!asset_package::distinct_entry(std::span<const FamilyAsset>(parsed.families.data(), index),
                                       asset, &FamilyAsset::family)) {
      return false;
    }
  }
  return true;
}

}
