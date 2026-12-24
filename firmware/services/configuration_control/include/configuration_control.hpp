#pragma once

#include <array>
#include <atomic>
#include <cstddef>
#include <cstdint>
#include <optional>
#include <span>
#include <string_view>

#include "configuration_service.hpp"
#include "freertos/FreeRTOS.h"
#include "freertos/event_groups.h"
#include "freertos/task.h"

namespace pitrig::transport {
class ITransport;
}

namespace pitrig::configuration {

using RebootHandler = void (*)(void* context);

class ConfigurationControl {
 public:
  static constexpr std::size_t kIoBufferSize = 32 + kMaximumPayloadSize;

  ~ConfigurationControl();

  using ApplyHandler = ValidationFailure (*)(ConfigurationDocument document,
                                             std::span<const std::uint8_t> payload, void* context);
  using OfferHandler = bool (*)(std::string_view version, void* context);

  [[nodiscard]] bool initialize(ConfigurationService& service, RebootHandler reboot_handler,
                                void* reboot_context, ApplyHandler apply_handler,
                                void* apply_context, OfferHandler offer_handler,
                                void* offer_context, std::span<std::uint8_t> io_buffer);
  void stop();

  void mark_composed();
  void hold_asset_memory(std::size_t font_bytes, std::size_t image_bytes);
  [[nodiscard]] bool wrote_within(std::uint32_t ms) const;

  void request_brightness(std::uint8_t percent);
  [[nodiscard]] std::uint8_t display_brightness() const;

  void consume(std::span<const std::uint8_t> line, transport::ITransport& reply);

  [[nodiscard]] std::span<std::uint8_t> reserve_line();
  void submit_line(std::size_t size, transport::ITransport& reply);
  void release_line();

 private:
  enum class RequestState : std::uint8_t {
    idle,
    writing,
    ready,
  };

  struct HeapWalk {
    std::size_t free_bytes{};
    std::size_t largest_block{};
  };

  static constexpr std::size_t kTaskStackSize = 7680;
  static constexpr UBaseType_t kTaskPriority = 4;
  static constexpr EventBits_t kComposedBit = 1U << 0U;
  static constexpr std::uint32_t kCompositionWaitMs = 10'000;
  static constexpr std::uint16_t kNoBrightness = 0x100;

  static void task_entry(void* context);
  static bool write_text(transport::ITransport& link, const char* text);
  void process();
  void store_brightness();
  void handle(std::span<const std::uint8_t> line);
  void answer_while_busy(std::span<const std::uint8_t> line, transport::ITransport& reply);
  void send_info();
  [[nodiscard]] int append_boot_fields(int written, bool safe_mode);
  [[nodiscard]] std::size_t largest_external_block(std::size_t free_bytes);
  void send_diagnostics();
  void handle_get(std::span<const std::uint8_t> argument);
  void handle_stored(std::span<const std::uint8_t> argument);
  void handle_apply(std::span<const std::uint8_t> argument);
  void handle_validate(std::span<const std::uint8_t> argument);
  void handle_set(std::span<const std::uint8_t> argument);
  void handle_reset_all();
  void handle_reset(std::span<const std::uint8_t> argument);
  void handle_reboot();
  void handle_panel(std::span<const std::uint8_t> argument);
  void handle_rotation(std::span<const std::uint8_t> argument);
  void handle_offer(std::span<const std::uint8_t> argument);
  [[nodiscard]] bool await_composition();
  [[nodiscard]] bool take_document(std::span<const std::uint8_t> argument, bool expect_payload,
                                   ConfigurationDocument& document,
                                   std::span<const std::uint8_t>& payload);
  bool write_reply(std::span<const std::uint8_t> data);
  bool send_text(const char* text);
  bool send_error(const ValidationFailure& failure);
  bool send_payload(ConfigurationDocument document, std::span<const std::uint8_t> payload);
  bool send_stored(ConfigurationDocument document,
                   const ConfigurationService::StoredPayload& stored);
  bool send_document_reply(const char* prefix, ConfigurationDocument document, const char* trailer);
  [[nodiscard]] transport::ITransport* reply() const { return reply_; }

  ConfigurationService* service_{};
  transport::ITransport* reply_{};
  RebootHandler reboot_handler_{};
  ApplyHandler apply_handler_{};
  void* apply_context_{};
  OfferHandler offer_handler_{};
  void* offer_context_{};
  void* reboot_context_{};
  TaskHandle_t task_{};
  StaticTask_t task_state_{};
  EventGroupHandle_t composed_{};
  StaticEventGroup_t composed_storage_{};
  std::array<StackType_t, kTaskStackSize / sizeof(StackType_t)> task_stack_{};
  std::span<std::uint8_t> io_buffer_{};
  std::size_t request_size_{};
  std::atomic<RequestState> request_state_{RequestState::idle};
  std::atomic<TickType_t> last_write_{};
  std::atomic<bool> written_{};
  std::atomic<std::uint16_t> requested_brightness_{kNoBrightness};
  std::atomic<std::size_t> font_memory_{};
  std::atomic<std::size_t> image_memory_{};
  std::optional<HeapWalk> heap_walk_{};
};

}
