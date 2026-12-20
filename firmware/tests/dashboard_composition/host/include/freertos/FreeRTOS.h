#pragma once

#include <stddef.h>
#include <stdint.h>

typedef uint32_t TickType_t;
typedef int BaseType_t;
typedef unsigned int UBaseType_t;
typedef uint8_t StackType_t;

typedef struct {
  void* host;
} StaticTask_t;

typedef struct {
  uint8_t* storage;
  size_t item_size;
  size_t length;
  size_t head;
  size_t count;
  void* host;
} StaticQueue_t;

typedef StaticQueue_t StaticSemaphore_t;
typedef struct HostTask* TaskHandle_t;
typedef StaticQueue_t* QueueHandle_t;
typedef QueueHandle_t SemaphoreHandle_t;
typedef void (*TaskFunction_t)(void*);

#define pdFALSE ((BaseType_t)0)
#define pdTRUE ((BaseType_t)1)
#define pdPASS pdTRUE
#define pdFAIL pdFALSE
#define portMAX_DELAY ((TickType_t)0xffffffffUL)
#define portTICK_PERIOD_MS ((TickType_t)1)
#define pdMS_TO_TICKS(milliseconds) ((TickType_t)(milliseconds))
#define tskNO_AFFINITY ((BaseType_t)0x7fffffff)
#define configMAX_PRIORITIES 25
