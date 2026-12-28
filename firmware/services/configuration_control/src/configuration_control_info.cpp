#include <algorithm>
#include <array>
#include <bit>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <string_view>

#include "boot_guard.hpp"
#include "configuration_control.hpp"
#include "control_protocol_generated.hpp"
#include "esp_app_desc.h"
#include "esp_heap_caps.h"
#include "esp_mac.h"
#include "esp_random.h"
#include "transport.hpp"

namespace pitrig::configuration {
namespace {

constexpr std::size_t kAllocatorStepsPerDoubling = 32;
constexpr std::size_t kMacBytes = 6;

std::uint32_t boot_identity() {
  static const std::uint32_t identity = esp_random();
  return identity;
}

int append_chip_id(char* const out, const std::size_t room) {
  std::array<std::uint8_t, kMacBytes> mac{};
  if (esp_read_mac(mac.data(), ESP_MAC_BASE) != ESP_OK) {
    return 0;
  }
  const int field = std::snprintf(out, room, ",id=%02X%02X%02X%02X%02X%02X", mac[0], mac[1], mac[2],
                                  mac[3], mac[4], mac[5]);
  return field > 0 && static_cast<std::size_t>(field) < room ? field : 0;
}

std::size_t largest_request(const std::size_t block) {
  const std::size_t step =
      std::max<std::size_t>(std::bit_floor(block) / kAllocatorStepsPerDoubling, 1);
  return block - block % step;
}

}

void ConfigurationControl::send_info() {
  const ConfigurationStatus status = service_->status();
  const std::string_view board = board_id_name(service_->hardware_board());
  const boot_guard::Status health = boot_guard::status();
  const std::string_view reset_reason = boot_guard::reset_cause_name(health.cause);
  const std::string_view last_phase = boot_guard::phase_name(health.phase);
  int written = std::snprintf(
      reinterpret_cast<char*>(io_buffer_.data()), io_buffer_.size(),
      PITRIG_CONTROL_PREFIX "OK:INFO:board=%.*s,firmware=%s,schema=%u,storage=%u,safe_mode=%u,"
      "boot_failures=%u,reset_reason=%.*s,last_phase=%.*s,keys=%u",
      static_cast<int>(board.size()), board.data(), esp_app_get_description()->version,
      static_cast<unsigned>(kConfigurationSchemaVersion), status.storage_available ? 1U : 0U,
      health.safe_mode ? 1U : 0U, static_cast<unsigned>(health.consecutive_failures),
      static_cast<int>(reset_reason.size()), reset_reason.data(),
      static_cast<int>(last_phase.size()), last_phase.data(),
      static_cast<unsigned>(service_->key_count()));
  for (std::size_t index = 0; written > 0 && index < kConfigurationDocumentCount; ++index) {
    const auto document = static_cast<ConfigurationDocument>(index);
    const std::string_view name = configuration_document_name(document);
    const std::string_view outcome = document_outcome_name(status.documents[index].outcome);
    const int field = std::snprintf(reinterpret_cast<char*>(io_buffer_.data()) + written,
                                    io_buffer_.size() - static_cast<std::size_t>(written),
                                    ",%.*s=%.*s:%lu", static_cast<int>(name.size()), name.data(),
                                    static_cast<int>(outcome.size()), outcome.data(),
                                    static_cast<unsigned long>(status.documents[index].generation));
    if (field <= 0) {
      written = 0;
      break;
    }
    written += field;
  }
  written = append_boot_fields(written, health.safe_mode);
  if (written > 0) {
    written += append_chip_id(reinterpret_cast<char*>(io_buffer_.data()) + written,
                              io_buffer_.size() - static_cast<std::size_t>(written));
  }
  if (written > 0 && static_cast<std::size_t>(written) + 1U < io_buffer_.size()) {
    io_buffer_[static_cast<std::size_t>(written)] = '\n';
    (void)write_reply(
        std::span<const std::uint8_t>(io_buffer_.data(), static_cast<std::size_t>(written) + 1U));
  }
}

int ConfigurationControl::append_boot_fields(const int written, const bool safe_mode) {
  if (written <= 0) {
    return written;
  }
  char* const out = reinterpret_cast<char*>(io_buffer_.data()) + written;
  const std::size_t room = io_buffer_.size() - static_cast<std::size_t>(written);
  const bool composed =
      composed_ != nullptr && (xEventGroupGetBits(composed_) & kComposedBit) != 0;
  const bool settled = composed && !safe_mode && heap_caps_get_total_size(MALLOC_CAP_SPIRAM) > 0;
  const std::size_t free_bytes = heap_caps_get_free_size(MALLOC_CAP_SPIRAM);
  const int field =
      settled
          ? std::snprintf(
                out, room,
                ",psram_free=%lu,psram_largest=%lu,font_memory=%lu,image_memory=%lu,boot=%08lx",
                static_cast<unsigned long>(free_bytes),
                static_cast<unsigned long>(largest_external_block(free_bytes)),
                static_cast<unsigned long>(font_memory_.load(std::memory_order_relaxed)),
                static_cast<unsigned long>(image_memory_.load(std::memory_order_relaxed)),
                static_cast<unsigned long>(boot_identity()))
          : std::snprintf(out, room, ",boot=%08lx", static_cast<unsigned long>(boot_identity()));
  return field > 0 && static_cast<std::size_t>(field) < room ? written + field : 0;
}

std::size_t ConfigurationControl::largest_external_block(const std::size_t free_bytes) {
  if (!heap_walk_.has_value()) {
    heap_walk_ = HeapWalk{.free_bytes = free_bytes,
                          .largest_block = heap_caps_get_largest_free_block(MALLOC_CAP_SPIRAM)};
  }
  const std::size_t taken_since =
      heap_walk_->free_bytes - std::min(free_bytes, heap_walk_->free_bytes);
  return largest_request(heap_walk_->largest_block -
                         std::min(taken_since, heap_walk_->largest_block));
}

}
