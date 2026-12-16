#pragma once

#include "freertos/FreeRTOS.h"

inline SemaphoreHandle_t xSemaphoreCreateMutexStatic(StaticSemaphore_t* const semaphore) {
  return semaphore;
}

inline BaseType_t xSemaphoreTake(const SemaphoreHandle_t semaphore, TickType_t) {
  semaphore->mutex.lock();
  return pdTRUE;
}

inline BaseType_t xSemaphoreGive(const SemaphoreHandle_t semaphore) {
  semaphore->mutex.unlock();
  return pdTRUE;
}
