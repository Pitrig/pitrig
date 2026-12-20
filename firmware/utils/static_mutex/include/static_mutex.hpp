#pragma once

#include "freertos/FreeRTOS.h"
#include "freertos/semphr.h"

namespace pitrig::sync {

class StaticMutex final {
 public:
  StaticMutex() : handle_(xSemaphoreCreateMutexStatic(&storage_)) {}

  StaticMutex(const StaticMutex&) = delete;
  StaticMutex& operator=(const StaticMutex&) = delete;
  StaticMutex(StaticMutex&&) = delete;
  StaticMutex& operator=(StaticMutex&&) = delete;

  void lock() { (void)xSemaphoreTake(handle_, portMAX_DELAY); }
  void unlock() { (void)xSemaphoreGive(handle_); }

 private:
  StaticSemaphore_t storage_{};
  SemaphoreHandle_t handle_{};
};

}
