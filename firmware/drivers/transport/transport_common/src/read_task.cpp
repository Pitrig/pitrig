#include "read_task.hpp"

#include "pitrig_features.hpp"
#if PITRIG_DEBUG
#include "debug_read_instrumentation.hpp"
#include "performance.hpp"
#endif

namespace pitrig::transport {

bool ReadTask::start(const char* const name, const TaskFunction_t entry, void* const context) {
  if (task_ != nullptr) {
    return false;
  }
  task_ = xTaskCreateStaticPinnedToCore(entry, name, stack_.size(), context, kPriority,
                                        stack_.data(), &state_, PITRIG_COMMUNICATION_CORE);
  if (task_ == nullptr) {
    return false;
  }
#if PITRIG_DEBUG
  performance::register_task(performance::TaskMetric::transport, task_);
#endif
  return true;
}

void ReadTask::stop() {
  if (task_ == nullptr) {
    return;
  }
#if PITRIG_DEBUG
  performance::unregister_task(performance::TaskMetric::transport);
  instrumentation::end();
#endif
  unwatch_task(task_);
  vTaskDelete(task_);
  task_ = nullptr;
}

}
