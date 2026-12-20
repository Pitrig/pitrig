#pragma once

#include <cstddef>
#include <cstdint>

#include "driver/uart.h"
#include "freertos/FreeRTOS.h"
#include "freertos/queue.h"
#include "read_task.hpp"
#include "transport.hpp"
#include "transport_instrumentation.hpp"

namespace pitrig::transport {

struct UartConfiguration {
  uart_port_t port{UART_NUM_0};
  int tx_pin{UART_PIN_NO_CHANGE};
  int rx_pin{UART_PIN_NO_CHANGE};
  std::uint32_t baud_rate{921'600};
  bool silence_esp_logs{};
};

class UartTransport final : public ITransport {
 public:
  UartTransport() = default;
  ~UartTransport() override;

  UartTransport(const UartTransport&) = delete;
  UartTransport& operator=(const UartTransport&) = delete;

  [[nodiscard]] bool configure(UartConfiguration configuration);
  bool start(DataHandler handler, void* context) override;
  void stop() override;
  bool write(std::span<const std::uint8_t> data) override;

  void silence_logs() override;

 private:
  static constexpr std::size_t kEventQueueDepth = 16;
  static constexpr std::size_t kDriverRxBufferSize = 2048;
  static constexpr std::size_t kRxFullThresholdBytes = 8;
  static constexpr std::uint8_t kRxTimeoutSymbols = 1;

  void process();

  UartConfiguration configuration_;
  ReadHandler handler_{};
  QueueHandle_t event_queue_{};
  ReadTask read_task_{};
  LogSilencer log_silencer_{};
  bool started_{};
};

}
