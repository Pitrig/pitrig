#include "display_rotation.hpp"

#include <array>
#include <cstddef>
#include <mutex>

#include "configuration_service.hpp"

namespace pitrig::configuration {
namespace {

constexpr std::uint8_t kRecordVersion = 1;

using RecordBytes = std::array<std::uint8_t, 2>;

[[nodiscard]] bool known(const std::uint8_t quarter_turns) {
  return quarter_turns == static_cast<std::uint8_t>(DisplayRotation::upright) ||
         quarter_turns == static_cast<std::uint8_t>(DisplayRotation::turned);
}

}

namespace display_rotation {

std::optional<DisplayRotation> stored(IConfigurationStorage& storage) {
  RecordBytes bytes{};
  std::size_t size{};
  const StorageRead read = storage.read_board(BoardRecord::rotation, bytes, size);
  if (read == StorageRead::absent) {
    return DisplayRotation::upright;
  }
  if (read != StorageRead::loaded || size != bytes.size() || bytes[0] != kRecordVersion ||
      !known(bytes[1])) {
    return std::nullopt;
  }
  return static_cast<DisplayRotation>(bytes[1]);
}

bool store(IConfigurationStorage& storage, const DisplayRotation rotation) {
  const RecordBytes bytes{kRecordVersion, static_cast<std::uint8_t>(rotation)};
  return storage.write_board(BoardRecord::rotation, bytes);
}

}

std::optional<DisplayRotation> ConfigurationService::rotation() const {
  const std::lock_guard<std::mutex> guard(board_record_lock_);
  if (storage_ == nullptr || !status_.storage_available) {
    return std::nullopt;
  }
  return display_rotation::stored(*storage_);
}

bool ConfigurationService::choose_rotation(const DisplayRotation rotation) {
  const std::lock_guard<std::mutex> guard(board_record_lock_);
  return storage_ != nullptr && status_.storage_available &&
         display_rotation::store(*storage_, rotation);
}

}
