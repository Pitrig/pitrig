#include <algorithm>
#include <array>
#include <chrono>
#include <cstdarg>
#include <cstddef>
#include <cstdio>
#include <cstdlib>

#include "esp_heap_caps.h"
#include "esp_log.h"
#include "esp_random.h"
#include "esp_rom_crc.h"
#include "esp_task_wdt.h"
#include "esp_timer.h"

namespace {

const auto kStart = std::chrono::steady_clock::now();
std::uint32_t random_state = 0x2545F491U;

[[nodiscard]] std::array<std::uint32_t, 256> crc_table() {
  std::array<std::uint32_t, 256> table{};
  for (std::uint32_t index = 0; index < table.size(); ++index) {
    std::uint32_t value = index;
    for (int bit = 0; bit < 8; ++bit) {
      value = (value & 1U) != 0 ? 0xEDB88320U ^ (value >> 1U) : value >> 1U;
    }
    table[index] = value;
  }
  return table;
}

[[nodiscard]] char level_letter(const esp_log_level_t level) {
  switch (level) {
    case ESP_LOG_ERROR:
      return 'E';
    case ESP_LOG_WARN:
      return 'W';
    case ESP_LOG_INFO:
      return 'I';
    default:
      return 'D';
  }
}

}

extern "C" {

int64_t esp_timer_get_time(void) {
  return std::chrono::duration_cast<std::chrono::microseconds>(std::chrono::steady_clock::now() -
                                                               kStart)
      .count();
}

void* heap_caps_malloc(const size_t size, uint32_t) { return std::malloc(size); }

void* heap_caps_calloc(const size_t count, const size_t size, uint32_t) {
  return std::calloc(count, size);
}

void* heap_caps_realloc(void* const pointer, const size_t size, uint32_t) {
  return std::realloc(pointer, size);
}

void* heap_caps_aligned_alloc(const size_t alignment, const size_t size, uint32_t) {
  const size_t accepted = std::max(alignment, alignof(std::max_align_t));
  return std::aligned_alloc(accepted, (size + accepted - 1) / accepted * accepted);
}

void heap_caps_free(void* const pointer) { std::free(pointer); }

size_t heap_caps_get_free_size(uint32_t) { return 32U * 1024U * 1024U; }

size_t heap_caps_get_largest_free_block(uint32_t) { return 32U * 1024U * 1024U; }

void esp_log_writev(const esp_log_level_t level, const char* const tag, const char* const format,
                    va_list args) {
  if (level > ESP_LOG_WARN) {
    return;
  }
  std::fprintf(stderr, "%c %s: ", level_letter(level), tag);
  std::vfprintf(stderr, format, args);
}

void esp_log_write(const esp_log_level_t level, const char* const tag, const char* const format,
                   ...) {
  va_list args;
  va_start(args, format);
  esp_log_writev(level, tag, format, args);
  va_end(args);
}

uint32_t esp_random(void) {
  random_state ^= random_state << 13U;
  random_state ^= random_state >> 17U;
  random_state ^= random_state << 5U;
  return random_state;
}

esp_err_t esp_task_wdt_add(TaskHandle_t) { return ESP_OK; }

esp_err_t esp_task_wdt_delete(TaskHandle_t) { return ESP_OK; }

esp_err_t esp_task_wdt_reset(void) { return ESP_OK; }

uint32_t esp_rom_crc32_le(const uint32_t crc, const uint8_t* const buffer, const uint32_t length) {
  static const std::array<std::uint32_t, 256> table = crc_table();
  std::uint32_t value = ~crc;
  for (std::uint32_t index = 0; index < length; ++index) {
    value = table[(value ^ buffer[index]) & 0xFFU] ^ (value >> 8U);
  }
  return ~value;
}

}
