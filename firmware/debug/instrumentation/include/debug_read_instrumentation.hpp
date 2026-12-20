#pragma once

#include <cstddef>
#include <cstdint>

namespace pitrig::transport {

enum class Overflow : std::uint8_t {
  fifo,
  buffer,
};

}

namespace pitrig::transport::instrumentation {

using BufferedBytes = std::size_t (*)(const void* context);

struct Stats {
  std::uint64_t received_bytes{};
  std::uint64_t read_events{};
  std::uint32_t fifo_overflows{};
  std::uint32_t buffer_full_events{};
  std::uint32_t dropped_bytes{};
  std::uint32_t buffered_bytes{};
  std::uint32_t maximum_read_gap_ms{};
  std::uint32_t maximum_handler_time_us{};
};

void begin();
void watch_buffer(BufferedBytes buffered_bytes, const void* context);
void end();
void record_read(std::size_t bytes);
void record_queued(std::size_t bytes);
void record_dequeued(std::size_t bytes);
void record_overflow(Overflow overflow);
void record_dropped(std::uint32_t total_bytes);
[[nodiscard]] Stats stats();
[[nodiscard]] std::size_t uart_buffered_bytes(const void* port);

class HandlerTimer final {
 public:
  HandlerTimer();
  ~HandlerTimer();

  HandlerTimer(const HandlerTimer&) = delete;
  HandlerTimer& operator=(const HandlerTimer&) = delete;

 private:
  std::int64_t started_at_us_;
};

}
