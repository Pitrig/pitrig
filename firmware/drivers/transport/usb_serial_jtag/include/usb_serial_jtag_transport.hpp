#pragma once

#include <cstddef>
#include <cstdint>

#include "freertos/FreeRTOS.h"
#include "freertos/semphr.h"
#include "read_task.hpp"
#include "transport.hpp"
#include "transport_instrumentation.hpp"

namespace pitrig::transport {

class UsbSerialJtagTransport final : public ITransport {
 public:
  UsbSerialJtagTransport() = default;
  ~UsbSerialJtagTransport() override;

  UsbSerialJtagTransport(const UsbSerialJtagTransport&) = delete;
  UsbSerialJtagTransport& operator=(const UsbSerialJtagTransport&) = delete;

  [[nodiscard]] static bool host_present();
  static void ignore_host_reset();

  bool start(DataHandler handler, void* context) override;
  void stop() override;
  bool write(std::span<const std::uint8_t> data) override;

  void silence_logs() override;

 private:
  static constexpr std::size_t kDriverRxBufferSize = 2048;
  static constexpr std::size_t kDriverTxBufferSize = 1024;
  static constexpr std::size_t kWriteChunkSize = kDriverTxBufferSize / 2;
  static constexpr TickType_t kWriteTimeout = pdMS_TO_TICKS(1'000);
  static constexpr TickType_t kWriteStallTimeout = pdMS_TO_TICKS(100);

  void process();
  void release_write_mutex();

  ReadHandler handler_{};
  ReadTask read_task_{};
  SemaphoreHandle_t write_mutex_{};
  StaticSemaphore_t write_mutex_state_{};
  LogSilencer log_silencer_{};
  bool started_{};
};

}
