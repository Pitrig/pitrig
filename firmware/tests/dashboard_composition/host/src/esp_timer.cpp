#include "esp_timer.h"

#include <atomic>
#include <chrono>
#include <condition_variable>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <mutex>
#include <thread>

struct esp_timer {
  esp_timer_create_args_t arguments{};
  std::mutex mutex;
  std::condition_variable changed;
  std::thread thread;
  bool running{};
};

namespace {

void tick(esp_timer* const timer, const std::chrono::microseconds period) {
  std::unique_lock lock(timer->mutex);
  while (!timer->changed.wait_for(lock, period, [timer] { return !timer->running; })) {
    lock.unlock();
    timer->arguments.callback(timer->arguments.arg);
    lock.lock();
  }
}

}

extern "C" {

esp_err_t esp_timer_create(const esp_timer_create_args_t* const arguments,
                           esp_timer_handle_t* const timer) {
  if (arguments == nullptr || arguments->callback == nullptr || timer == nullptr) {
    return ESP_ERR_INVALID_ARG;
  }
  *timer = new esp_timer{};
  (*timer)->arguments = *arguments;
  return ESP_OK;
}

esp_err_t esp_timer_start_periodic(const esp_timer_handle_t timer, const uint64_t period_us) {
  const std::lock_guard lock(timer->mutex);
  if (timer->running) {
    return ESP_ERR_INVALID_STATE;
  }
  timer->running = true;
  timer->thread = std::thread(tick, timer, std::chrono::microseconds(period_us));
  return ESP_OK;
}

esp_err_t esp_timer_stop(const esp_timer_handle_t timer) {
  if (timer->thread.get_id() == std::this_thread::get_id()) {
    std::fprintf(stderr, "host esp_timer: a callback stopping its own timer is not stood in for\n");
    std::abort();
  }
  {
    const std::lock_guard lock(timer->mutex);
    if (!timer->running) {
      return ESP_ERR_INVALID_STATE;
    }
    timer->running = false;
  }
  timer->changed.notify_all();
  if (timer->thread.joinable()) {
    timer->thread.join();
  }
  return ESP_OK;
}

esp_err_t esp_timer_delete(const esp_timer_handle_t timer) {
  if (timer->running) {
    return ESP_ERR_INVALID_STATE;
  }
  delete timer;
  return ESP_OK;
}
}
