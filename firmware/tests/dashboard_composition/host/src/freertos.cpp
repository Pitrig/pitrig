#include <chrono>
#include <condition_variable>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <mutex>
#include <new>
#include <thread>

#include "freertos/FreeRTOS.h"
#include "freertos/queue.h"
#include "freertos/semphr.h"
#include "freertos/task.h"

struct HostTask {
  std::mutex mutex;
  std::condition_variable wake;
  std::uint32_t notifications{};
};

namespace {

using Clock = std::chrono::steady_clock;

const Clock::time_point kStart = Clock::now();
thread_local HostTask* current_task = nullptr;

struct HostQueue {
  std::mutex mutex;
  std::condition_variable changed;
};

struct HostMutex {
  std::recursive_timed_mutex mutex;
};

[[noreturn]] void unsupported(const char* const what) {
  std::fprintf(stderr, "host FreeRTOS: %s is not stood in for\n", what);
  std::abort();
}

[[nodiscard]] Clock::time_point deadline(const TickType_t ticks) {
  return Clock::now() + std::chrono::milliseconds(ticks);
}

TaskHandle_t start(const TaskFunction_t function, void* const parameter) {
  auto* const task = new HostTask();
  std::thread([task, function, parameter] {
    current_task = task;
    function(parameter);
  }).detach();
  return task;
}

}

extern "C" {

TaskHandle_t xTaskCreateStaticPinnedToCore(const TaskFunction_t function, const char*, uint32_t,
                                           void* const parameter, UBaseType_t, StackType_t*,
                                           StaticTask_t*, BaseType_t) {
  return start(function, parameter);
}

BaseType_t xTaskCreatePinnedToCore(const TaskFunction_t function, const char*, uint32_t,
                                   void* const parameter, UBaseType_t, TaskHandle_t* const task,
                                   BaseType_t) {
  const TaskHandle_t created = start(function, parameter);
  if (task != nullptr) {
    *task = created;
  }
  return pdPASS;
}

TickType_t xTaskGetTickCount(void) {
  return static_cast<TickType_t>(
      std::chrono::duration_cast<std::chrono::milliseconds>(Clock::now() - kStart).count());
}

void vTaskDelay(const TickType_t ticks) { std::this_thread::sleep_for(std::chrono::milliseconds(ticks)); }

BaseType_t xTaskDelayUntil(TickType_t* const previous_wake, const TickType_t increment) {
  *previous_wake += increment;
  const TickType_t now = xTaskGetTickCount();
  if (*previous_wake > now) {
    vTaskDelay(*previous_wake - now);
  }
  return pdTRUE;
}

void vTaskDelete(const TaskHandle_t task) {
  if (task != nullptr && task != current_task) {
    unsupported("deleting another task");
  }
  for (;;) {
    std::this_thread::sleep_for(std::chrono::hours(1));
  }
}

TaskHandle_t xTaskGetCurrentTaskHandle(void) { return current_task; }

UBaseType_t uxTaskPriorityGet(TaskHandle_t) { return 0; }

void vTaskPrioritySet(TaskHandle_t, UBaseType_t) {}

BaseType_t xTaskNotifyGive(const TaskHandle_t task) {
  {
    const std::lock_guard<std::mutex> lock(task->mutex);
    ++task->notifications;
  }
  task->wake.notify_all();
  return pdPASS;
}

uint32_t ulTaskNotifyTake(const BaseType_t clear_on_exit, const TickType_t ticks_to_wait) {
  HostTask* const task = current_task;
  if (task == nullptr) {
    unsupported("a notification wait outside a task");
  }
  std::unique_lock<std::mutex> lock(task->mutex);
  const auto ready = [task] { return task->notifications > 0; };
  if (ticks_to_wait == portMAX_DELAY) {
    task->wake.wait(lock, ready);
  } else if (!task->wake.wait_until(lock, deadline(ticks_to_wait), ready)) {
    return 0;
  }
  const std::uint32_t taken = task->notifications;
  task->notifications = clear_on_exit != pdFALSE ? 0 : taken - 1;
  return taken;
}

QueueHandle_t xQueueCreateStatic(const UBaseType_t length, const UBaseType_t item_size,
                                 uint8_t* const storage, StaticQueue_t* const queue) {
  queue->storage = storage;
  queue->item_size = item_size;
  queue->length = length;
  queue->head = 0;
  queue->count = 0;
  queue->host = new HostQueue();
  return queue;
}

BaseType_t xQueueSend(const QueueHandle_t queue, const void* const item,
                      const TickType_t ticks_to_wait) {
  auto& host = *static_cast<HostQueue*>(queue->host);
  std::unique_lock<std::mutex> lock(host.mutex);
  const auto room = [queue] { return queue->count < queue->length; };
  if (!host.changed.wait_until(lock, deadline(ticks_to_wait == portMAX_DELAY ? 3'600'000 : ticks_to_wait), room)) {
    return pdFALSE;
  }
  const std::size_t tail = (queue->head + queue->count) % queue->length;
  std::memcpy(queue->storage + tail * queue->item_size, item, queue->item_size);
  ++queue->count;
  host.changed.notify_all();
  return pdTRUE;
}

BaseType_t xQueueReceive(const QueueHandle_t queue, void* const item,
                         const TickType_t ticks_to_wait) {
  auto& host = *static_cast<HostQueue*>(queue->host);
  std::unique_lock<std::mutex> lock(host.mutex);
  const auto filled = [queue] { return queue->count > 0; };
  if (!host.changed.wait_until(lock, deadline(ticks_to_wait == portMAX_DELAY ? 3'600'000 : ticks_to_wait), filled)) {
    return pdFALSE;
  }
  std::memcpy(item, queue->storage + queue->head * queue->item_size, queue->item_size);
  queue->head = (queue->head + 1) % queue->length;
  --queue->count;
  host.changed.notify_all();
  return pdTRUE;
}

void vQueueDelete(const QueueHandle_t queue) { delete static_cast<HostQueue*>(queue->host); }

SemaphoreHandle_t xSemaphoreCreateRecursiveMutexStatic(StaticSemaphore_t* const semaphore) {
  semaphore->host = new HostMutex();
  return semaphore;
}

BaseType_t xSemaphoreTakeRecursive(const SemaphoreHandle_t semaphore,
                                   const TickType_t ticks_to_wait) {
  auto& host = *static_cast<HostMutex*>(semaphore->host);
  if (ticks_to_wait == portMAX_DELAY) {
    host.mutex.lock();
    return pdTRUE;
  }
  return host.mutex.try_lock_for(std::chrono::milliseconds(ticks_to_wait)) ? pdTRUE : pdFALSE;
}

BaseType_t xSemaphoreGiveRecursive(const SemaphoreHandle_t semaphore) {
  static_cast<HostMutex*>(semaphore->host)->mutex.unlock();
  return pdTRUE;
}

SemaphoreHandle_t xSemaphoreCreateBinaryStatic(StaticSemaphore_t* const semaphore) {
  semaphore->length = 1;
  semaphore->count = 0;
  semaphore->host = new HostQueue();
  return semaphore;
}

SemaphoreHandle_t xSemaphoreCreateMutexStatic(StaticSemaphore_t* const semaphore) {
  (void)xSemaphoreCreateBinaryStatic(semaphore);
  semaphore->count = 1;
  return semaphore;
}

BaseType_t xSemaphoreTake(const SemaphoreHandle_t semaphore, const TickType_t ticks_to_wait) {
  auto& host = *static_cast<HostQueue*>(semaphore->host);
  std::unique_lock<std::mutex> lock(host.mutex);
  const auto given = [semaphore] { return semaphore->count > 0; };
  if (!host.changed.wait_until(
          lock, deadline(ticks_to_wait == portMAX_DELAY ? 3'600'000 : ticks_to_wait), given)) {
    return pdFALSE;
  }
  --semaphore->count;
  return pdTRUE;
}

BaseType_t xSemaphoreGive(const SemaphoreHandle_t semaphore) {
  auto& host = *static_cast<HostQueue*>(semaphore->host);
  const std::lock_guard<std::mutex> lock(host.mutex);
  if (semaphore->count >= semaphore->length) {
    return pdFALSE;
  }
  ++semaphore->count;
  host.changed.notify_all();
  return pdTRUE;
}

}
