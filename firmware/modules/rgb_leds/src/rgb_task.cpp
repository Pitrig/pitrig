#include <array>

#include "esp_heap_caps.h"
#include "freertos/FreeRTOS.h"
#include "freertos/semphr.h"
#include "freertos/task.h"
#include "logger.hpp"
#include "pitrig_features.hpp"
#include "rgb_frames.hpp"
#include "rgb_leds.hpp"
#if PITRIG_DEBUG
#include "performance.hpp"
#endif

namespace pitrig::rgb_leds {
namespace {

constexpr std::uint32_t kStopWaitMs = 1000;
constexpr std::uint32_t kExtinguishWaitMs = 300;

struct TaskMemory {
  StaticTask_t task;
  StaticSemaphore_t parked;
  std::array<StackType_t, kTaskStackBytes / sizeof(StackType_t)> stack;
};

}

bool RgbLeds::reserve_task() {
  if (task_ != nullptr) {
    return true;
  }
  if (task_memory_ == nullptr) {
    task_memory_ = heap_caps_calloc(1, sizeof(TaskMemory), MALLOC_CAP_INTERNAL | MALLOC_CAP_8BIT);
  }
  if (task_memory_ == nullptr) {
    log::error(kLedTag, "No memory for the frame task");
    return false;
  }
  auto& memory = *static_cast<TaskMemory*>(task_memory_);
  if (parked_ == nullptr) {
    parked_ = xSemaphoreCreateBinaryStatic(&memory.parked);
  }
  if (parked_ != nullptr) {
    task_ = xTaskCreateStaticPinnedToCore(&RgbLeds::task_entry, "rgb_leds", memory.stack.size(),
                                          this, kTaskPriority, memory.stack.data(), &memory.task,
                                          PITRIG_COMMUNICATION_CORE);
  }
  if (task_ == nullptr) {
    log::error(kLedTag, "Frame task did not start");
    return false;
  }
#if PITRIG_DEBUG
  performance::register_task(performance::TaskMetric::rgb_leds, task_);
#endif
  return true;
}

bool RgbLeds::settle() {
  if (!awake_) {
    return true;
  }
  if (xSemaphoreTake(static_cast<SemaphoreHandle_t>(parked_), 0) != pdTRUE) {
    log::error(kLedTag, "Previous frame task has not finished yet");
    return false;
  }
  awake_ = false;
  return true;
}

void RgbLeds::stop() {
  running_.store(false);
  if (awake_) {
    if (xSemaphoreTake(static_cast<SemaphoreHandle_t>(parked_), pdMS_TO_TICKS(kStopWaitMs)) !=
        pdTRUE) {
      log::error(kLedTag, "Frame task did not finish; leaving its outputs open");
      return;
    }
    awake_ = false;
  }
  teardown();
}

void RgbLeds::extinguish() {
  extinguished_.store(true);
  if (!running_.load()) {
    return;
  }
  vTaskPrioritySet(static_cast<TaskHandle_t>(task_), uxTaskPriorityGet(nullptr));
  const auto parked = static_cast<SemaphoreHandle_t>(parked_);
  if (xSemaphoreTake(parked, pdMS_TO_TICKS(kExtinguishWaitMs)) != pdTRUE) {
    log::warn(kLedTag, "Lamps did not go dark in time");
    return;
  }
  (void)xSemaphoreGive(parked);
}

void RgbLeds::task_entry(void* const context) { static_cast<RgbLeds*>(context)->run(); }

}
