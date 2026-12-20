#include <chrono>
#include <mutex>

#include "esp_lvgl_port.h"

namespace {

std::recursive_timed_mutex& lvgl_mutex() {
  static std::recursive_timed_mutex mutex;
  return mutex;
}

}

extern "C" {

bool lvgl_port_lock(const uint32_t timeout_ms) {
  if (timeout_ms == 0) {
    lvgl_mutex().lock();
    return true;
  }
  return lvgl_mutex().try_lock_for(std::chrono::milliseconds(timeout_ms));
}

void lvgl_port_unlock(void) { lvgl_mutex().unlock(); }

void lvgl_port_disp_note_feed_line(void) {}

esp_err_t lvgl_port_disp_set_tear_free(lv_display_t*, bool) { return ESP_OK; }

esp_err_t lvgl_port_task_wake(lvgl_port_event_type_t, void*) { return ESP_OK; }

}
