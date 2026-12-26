#include <cstdint>

#include "application.hpp"
#include "esp_system.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "module_composition.hpp"

namespace pitrig {
namespace {

constexpr std::uint32_t kReplyDrainMs = 100;

}

void reboot(void* const context) {
  module_composition::prepare_restart(static_cast<Application*>(context)->modules);
  vTaskDelay(pdMS_TO_TICKS(kReplyDrainMs));
  esp_restart();
}

}
