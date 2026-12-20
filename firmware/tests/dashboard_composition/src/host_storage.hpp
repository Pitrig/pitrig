#pragma once

#include <algorithm>
#include <array>
#include <cstddef>
#include <cstdint>
#include <optional>
#include <span>
#include <utility>
#include <vector>

#include "asset_storage.hpp"
#include "configuration_storage.hpp"

namespace pitrig::host {

using Bytes = std::vector<std::uint8_t>;

class ConfigurationStorage final : public configuration::IConfigurationStorage {
 public:
  bool initialize() override { return true; }

  configuration::StorageRead read(const configuration::ConfigurationDocument document,
                                  const std::span<std::uint8_t> destination,
                                  std::size_t& size) override {
    return copy(documents_[static_cast<std::size_t>(document)], destination, size);
  }

  bool write(const configuration::ConfigurationDocument document,
             const std::span<const std::uint8_t> data) override {
    documents_[static_cast<std::size_t>(document)] = Bytes(data.begin(), data.end());
    return true;
  }

  bool erase(const configuration::ConfigurationDocument document) override {
    documents_[static_cast<std::size_t>(document)].reset();
    return true;
  }

  bool reset() override {
    documents_ = {};
    settings_.reset();
    return true;
  }

  configuration::StorageRead read_settings(const std::span<std::uint8_t> destination,
                                           std::size_t& size) override {
    return copy(settings_, destination, size);
  }

  bool write_settings(const std::span<const std::uint8_t> data) override {
    settings_ = Bytes(data.begin(), data.end());
    return true;
  }

  configuration::StorageRead read_board(const configuration::BoardRecord record,
                                        const std::span<std::uint8_t> destination,
                                        std::size_t& size) override {
    return copy(board_[static_cast<std::size_t>(record)], destination, size);
  }

  bool write_board(const configuration::BoardRecord record,
                   const std::span<const std::uint8_t> data) override {
    board_[static_cast<std::size_t>(record)] = Bytes(data.begin(), data.end());
    return true;
  }

  bool holds_documents() override {
    return std::any_of(documents_.begin(), documents_.end(),
                       [](const std::optional<Bytes>& stored) { return stored.has_value(); });
  }

 private:
  static configuration::StorageRead copy(const std::optional<Bytes>& stored,
                                         const std::span<std::uint8_t> destination,
                                         std::size_t& size) {
    if (!stored.has_value()) {
      return configuration::StorageRead::absent;
    }
    if (stored->size() > destination.size()) {
      return configuration::StorageRead::failed;
    }
    std::copy(stored->begin(), stored->end(), destination.begin());
    size = stored->size();
    return configuration::StorageRead::loaded;
  }

  std::array<std::optional<Bytes>, configuration::kConfigurationDocumentCount> documents_{};
  std::optional<Bytes> settings_{};
  std::array<std::optional<Bytes>, 2> board_{};
};

class AssetStorage final : public asset_storage::IStorage {
 public:
  explicit AssetStorage(const std::size_t partition_size) : bytes_(partition_size, kErased) {}

  void hold(const std::span<const std::uint8_t> package) {
    std::fill(bytes_.begin(), bytes_.end(), kErased);
    std::copy_n(package.begin(), std::min(package.size(), bytes_.size()), bytes_.begin());
  }

  bool initialize() override { return true; }

  bool map(std::span<const std::uint8_t>& bytes) override {
    bytes = bytes_;
    return true;
  }

  void unmap() override {}

  bool erase() override {
    std::fill(bytes_.begin(), bytes_.end(), kErased);
    return true;
  }

  bool erase(const std::size_t bytes) override {
    std::fill_n(bytes_.begin(), std::min(bytes, bytes_.size()), kErased);
    return true;
  }

  bool write(const std::size_t offset, const std::span<const std::uint8_t> bytes) override {
    if (offset + bytes.size() > bytes_.size()) {
      return false;
    }
    std::copy(bytes.begin(), bytes.end(), bytes_.begin() + static_cast<std::ptrdiff_t>(offset));
    return true;
  }

 private:
  static constexpr std::uint8_t kErased = 0xFF;

  Bytes bytes_;
};

}
