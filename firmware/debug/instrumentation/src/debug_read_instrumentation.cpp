#include "debug_read_instrumentation.hpp"

#include <atomic>

#include "driver/uart.h"
#include "esp_err.h"
#include "esp_timer.h"
#include "performance.hpp"

namespace pitrig::transport::instrumentation {
namespace {

std::atomic<std::uint64_t> received_bytes;
std::atomic<std::uint64_t> read_events;
std::atomic<std::uint32_t> fifo_overflows;
std::atomic<std::uint32_t> buffer_full_events;
std::atomic<std::uint32_t> dropped_bytes;
std::atomic<std::uint32_t> queued_bytes;
std::atomic<std::uint32_t> maximum_read_gap_ms;
std::atomic<std::uint32_t> maximum_handler_time_us;
std::atomic<BufferedBytes> buffered_bytes_source;
std::atomic<const void*> buffered_bytes_context;
std::int64_t last_read_at_us;

}

void begin() {
  end();
  received_bytes.store(0, std::memory_order_relaxed);
  read_events.store(0, std::memory_order_relaxed);
  fifo_overflows.store(0, std::memory_order_relaxed);
  buffer_full_events.store(0, std::memory_order_relaxed);
  dropped_bytes.store(0, std::memory_order_relaxed);
  queued_bytes.store(0, std::memory_order_relaxed);
  maximum_read_gap_ms.store(0, std::memory_order_relaxed);
  maximum_handler_time_us.store(0, std::memory_order_relaxed);
  last_read_at_us = 0;
}

void watch_buffer(const BufferedBytes buffered_bytes, const void* const context) {
  buffered_bytes_context.store(context, std::memory_order_relaxed);
  buffered_bytes_source.store(buffered_bytes, std::memory_order_release);
}

void end() {
  buffered_bytes_source.store(nullptr, std::memory_order_release);
  buffered_bytes_context.store(nullptr, std::memory_order_relaxed);
}

void record_read(const std::size_t bytes) {
  const std::int64_t read_at_us = esp_timer_get_time();
  if (last_read_at_us != 0) {
    performance::record_maximum(maximum_read_gap_ms,
                                static_cast<std::uint32_t>((read_at_us - last_read_at_us) / 1'000));
  }
  last_read_at_us = read_at_us;
  received_bytes.fetch_add(static_cast<std::uint64_t>(bytes), std::memory_order_relaxed);
  read_events.fetch_add(1, std::memory_order_relaxed);
}

void record_queued(const std::size_t bytes) {
  queued_bytes.fetch_add(static_cast<std::uint32_t>(bytes), std::memory_order_relaxed);
  record_read(bytes);
}

void record_dequeued(const std::size_t bytes) {
  queued_bytes.fetch_sub(static_cast<std::uint32_t>(bytes), std::memory_order_relaxed);
}

void record_overflow(const Overflow overflow) {
  (overflow == Overflow::fifo ? fifo_overflows : buffer_full_events)
      .fetch_add(1, std::memory_order_relaxed);
}

void record_dropped(const std::uint32_t total_bytes) {
  dropped_bytes.store(total_bytes, std::memory_order_relaxed);
}

Stats stats() {
  std::uint32_t buffered = queued_bytes.load(std::memory_order_relaxed);
  const BufferedBytes source = buffered_bytes_source.load(std::memory_order_acquire);
  const void* const context = buffered_bytes_context.load(std::memory_order_relaxed);
  if (source != nullptr && context != nullptr) {
    buffered += static_cast<std::uint32_t>(source(context));
  }
  return {
      .received_bytes = received_bytes.load(std::memory_order_relaxed),
      .read_events = read_events.load(std::memory_order_relaxed),
      .fifo_overflows = fifo_overflows.load(std::memory_order_relaxed),
      .buffer_full_events = buffer_full_events.load(std::memory_order_relaxed),
      .dropped_bytes = dropped_bytes.load(std::memory_order_relaxed),
      .buffered_bytes = buffered,
      .maximum_read_gap_ms = maximum_read_gap_ms.load(std::memory_order_relaxed),
      .maximum_handler_time_us = maximum_handler_time_us.load(std::memory_order_relaxed),
  };
}

std::size_t uart_buffered_bytes(const void* const port) {
  std::size_t bytes = 0;
  ESP_ERROR_CHECK_WITHOUT_ABORT(
      uart_get_buffered_data_len(*static_cast<const uart_port_t*>(port), &bytes));
  return bytes;
}

HandlerTimer::HandlerTimer() : started_at_us_(esp_timer_get_time()) {}

HandlerTimer::~HandlerTimer() {
  performance::record_maximum(maximum_handler_time_us,
                              static_cast<std::uint32_t>(esp_timer_get_time() - started_at_us_));
}

}
