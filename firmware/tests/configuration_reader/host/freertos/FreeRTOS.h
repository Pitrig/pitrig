#pragma once

#include <cstdint>
#include <mutex>

using TickType_t = std::uint32_t;
using BaseType_t = int;

struct StaticSemaphore_t {
  std::mutex mutex;
};

using SemaphoreHandle_t = StaticSemaphore_t*;

inline constexpr BaseType_t pdTRUE = 1;
inline constexpr TickType_t portMAX_DELAY = 0xffffffffU;
