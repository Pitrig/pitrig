#pragma once

#include <array>
#include <cstddef>

#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "transport_watchdog.hpp"

namespace pitrig::transport {

inline constexpr std::size_t kReadChunkSize = 512;

class ReadTask final {
 public:
  template <auto Run, typename Owner>
  [[nodiscard]] bool start(const char* const name, Owner& owner) {
    return start(
        name,
        [](void* const context) {
          watch_current_task();
          (static_cast<Owner*>(context)->*Run)();
        },
        &owner);
  }

  void stop();

 private:
  static constexpr std::size_t kStackSize = 4096;
  static constexpr UBaseType_t kPriority = 5;

  [[nodiscard]] bool start(const char* name, TaskFunction_t entry, void* context);

  TaskHandle_t task_{};
  StaticTask_t state_{};
  std::array<StackType_t, kStackSize / sizeof(StackType_t)> stack_{};
};

}
