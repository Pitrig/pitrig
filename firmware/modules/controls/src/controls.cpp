#include "controls.hpp"

#include <array>
#include <new>

#include "control_plan.hpp"
#include "control_state.hpp"
#include "esp_heap_caps.h"
#include "esp_task_wdt.h"
#include "esp_timer.h"
#include "freertos/FreeRTOS.h"
#include "freertos/semphr.h"
#include "freertos/task.h"
#include "logger.hpp"
#include "pitrig_features.hpp"
#if PITRIG_DEBUG
#include "performance.hpp"
#endif

namespace pitrig::controls {
namespace {

constexpr std::uint32_t kTickMs = 10;
constexpr std::uint32_t kTaskStackBytes = 3072;
constexpr UBaseType_t kTaskPriority = 3;
constexpr std::uint32_t kStopWaitMs = 1000;

struct TaskMemory {
  StaticTask_t task;
  StaticSemaphore_t parked;
  std::array<StackType_t, kTaskStackBytes / sizeof(StackType_t)> stack;
};

template <typename Type>
[[nodiscard]] Type* allocate() {
  void* memory = heap_caps_calloc(1, sizeof(Type), MALLOC_CAP_SPIRAM | MALLOC_CAP_8BIT);
  if (memory == nullptr) {
    memory = heap_caps_calloc(1, sizeof(Type), MALLOC_CAP_8BIT);
  }
  return memory == nullptr ? nullptr : new (memory) Type{};
}

[[nodiscard]] std::uint64_t now() { return static_cast<std::uint64_t>(esp_timer_get_time()); }

}

bool used(const configuration::ApplicationConfiguration& configuration) {
  return controls_used(configuration.dashboard);
}

Controls::~Controls() { stop(); }

bool Controls::plan_matches(const telemetry::ITelemetryRegistry& registry,
                            const configuration::ApplicationConfiguration& configuration) const {
  if (!running_.load() || plan_ == nullptr || candidate_plan_ == nullptr) {
    return !used(configuration);
  }
  build_plan(configuration, registry, *candidate_plan_);
  return *candidate_plan_ == *plan_;
}

bool Controls::reserve() {
  if (task_ != nullptr) {
    return true;
  }
  if (plan_ == nullptr) {
    plan_ = allocate<Plan>();
  }
  if (candidate_plan_ == nullptr) {
    candidate_plan_ = allocate<Plan>();
  }
  if (state_ == nullptr) {
    state_ = allocate<State>();
  }
  if (task_memory_ == nullptr) {
    task_memory_ = heap_caps_calloc(1, sizeof(TaskMemory), MALLOC_CAP_INTERNAL | MALLOC_CAP_8BIT);
  }
  if (plan_ == nullptr || candidate_plan_ == nullptr || state_ == nullptr ||
      task_memory_ == nullptr) {
    log::error(kTag, "No memory for the button controls");
    return false;
  }
  auto& memory = *static_cast<TaskMemory*>(task_memory_);
  if (parked_ == nullptr) {
    parked_ = xSemaphoreCreateBinaryStatic(&memory.parked);
  }
  if (parked_ != nullptr) {
    task_ = xTaskCreateStaticPinnedToCore(&Controls::task_entry, "controls", memory.stack.size(),
                                          this, kTaskPriority, memory.stack.data(), &memory.task,
                                          PITRIG_COMMUNICATION_CORE);
  }
  if (task_ == nullptr) {
    log::error(kTag, "Control task did not start");
    return false;
  }
#if PITRIG_DEBUG
  performance::register_task(performance::TaskMetric::controls, task_);
#endif
  return true;
}

bool Controls::settle() {
  if (!awake_) {
    return true;
  }
  if (xSemaphoreTake(static_cast<SemaphoreHandle_t>(parked_), 0) != pdTRUE) {
    log::error(kTag, "Previous control task has not finished yet");
    return false;
  }
  awake_ = false;
  return true;
}

bool Controls::start(events::EventBus& event_bus, const telemetry::ITelemetryRegistry& registry,
                     const telemetry::ITelemetryReader& reader, const SettingsPort& settings,
                     DashboardTarget* const dashboard, const keys::Keys* const keys,
                     const configuration::ApplicationConfiguration& configuration) {
  if (running_.load()) {
    return true;
  }
  if (settings.display_percent == nullptr || settings.store_display_percent == nullptr ||
      !settle() || !reserve()) {
    return false;
  }
  build_plan(configuration, registry, *plan_);
  *state_ = State{};
  event_bus_ = &event_bus;
  keys_ = keys;
  reader_ = &reader;
  settings_ = settings;
  dashboard_ = dashboard;
  state_->activity_us = now();
  state_->display_percent = settings.display_percent(settings.context);
  awake_ = true;
  running_.store(true);
  xTaskNotifyGive(static_cast<TaskHandle_t>(task_));
  return true;
}

void Controls::stop() {
  running_.store(false);
  if (!awake_) {
    return;
  }
  if (xSemaphoreTake(static_cast<SemaphoreHandle_t>(parked_), pdMS_TO_TICKS(kStopWaitMs)) !=
      pdTRUE) {
    log::error(kTag, "Control task did not finish");
    return;
  }
  awake_ = false;
}

void Controls::task_entry(void* const context) { static_cast<Controls*>(context)->run(); }

void Controls::run() {
  for (;;) {
    (void)ulTaskNotifyTake(pdTRUE, portMAX_DELAY);
    if (running_.load()) {
      (void)esp_task_wdt_add(nullptr);
      follow_until_stopped();
      store_brightness(now(), true);
      (void)esp_task_wdt_delete(nullptr);
    }
    (void)xSemaphoreGive(static_cast<SemaphoreHandle_t>(parked_));
  }
}

void Controls::follow_until_stopped() {
  const TickType_t period = pdMS_TO_TICKS(kTickMs);
  TickType_t wake = xTaskGetTickCount();
  while (running_.load()) {
    tick(now());
    (void)esp_task_wdt_reset();
    if (xTaskDelayUntil(&wake, period) == pdFALSE) {
      vTaskDelay(1);
      wake = xTaskGetTickCount();
    }
  }
}

void Controls::tick(const std::uint64_t now_us) {
  follow_buttons(now_us);
  follow_switch();
  follow_rules(now_us);
  return_home(now_us);
  follow_session();
  store_brightness(now_us, false);
}

std::uint32_t Controls::read_unsigned(const telemetry::Handle handle) const {
  if (!handle.valid()) {
    return 0;
  }
  const telemetry::TelemetryRead read = reader_->read(handle);
  return read.available && read.handle.type == telemetry::ValueType::uint32
             ? read.value.typed.uint32_value
             : 0;
}

std::uint8_t Controls::active_screen() const {
  return dashboard_ == nullptr ? 0 : dashboard_->active_screen();
}

bool Controls::post(const DashboardCommand& command) {
  if (dashboard_ == nullptr) {
    return false;
  }
  if (!dashboard_->post(command)) {
    log::warn(kTag, "Dashboard command dropped");
    return false;
  }
  if (command.kind == CommandKind::show_screen || command.kind == CommandKind::step_screen) {
    state_->rule_request = kNone;
  }
  return true;
}

bool Controls::show_screen(const std::uint8_t screen) {
  return screen != kNone && post({.kind = CommandKind::show_screen, .screen = screen});
}

}
