#include "display.hpp"

#include <atomic>
#include <cstdint>

#include "backlight.hpp"
#include "display_driver_configuration.hpp"
#include "esp_err.h"
#include "esp_log.h"
#include "esp_lvgl_port.h"
#include "freertos/FreeRTOS.h"
#include "freertos/semphr.h"
#include "freertos/task.h"
#include "pitrig_features.hpp"
#include "port_display.hpp"
#if PITRIG_DEBUG
#include "display_instrumentation.hpp"
#endif

namespace pitrig::display {
namespace {

constexpr char kTag[] = "display";
constexpr int kLvglTaskCore = PITRIG_RENDER_CORE;
constexpr std::uint32_t kInitialFrameTimeoutMs = 1'000;
constexpr int kLvglTaskStackBytes = 10'240;
constexpr std::uint32_t kTaskMaxSleepMs = 16;
constexpr std::uint32_t kTimerPeriodMs = 2;

struct DisplayState {
  StaticSemaphore_t refresh_signal_storage{};
  SemaphoreHandle_t refresh_signal{};
  std::atomic<bool> rendering{false};
  Backlight backlight{};
  const driver::Driver* driver{};
  Composition composition{};
};

DisplayState state;
std::atomic<DisplayState*> active_state{nullptr};

[[nodiscard]] DisplayState* state_of(lv_display_t* const display) {
  return display == nullptr ? nullptr
                            : static_cast<DisplayState*>(lv_display_get_user_data(display));
}

[[nodiscard]] DisplayState* state_of(lv_event_t* const event) {
  return static_cast<DisplayState*>(lv_event_get_user_data(event));
}

void on_rendering_started(lv_event_t* const event) {
  if (DisplayState* const display_state = state_of(event); display_state != nullptr) {
    display_state->rendering.store(true, std::memory_order_release);
  }
}

void on_rendering_finished(lv_event_t* const event) {
  if (DisplayState* const display_state = state_of(event); display_state != nullptr) {
    display_state->rendering.store(false, std::memory_order_release);
  }
}

void on_refresh_ready(lv_event_t* const event) {
  const auto signal = static_cast<SemaphoreHandle_t>(lv_event_get_user_data(event));
  xSemaphoreGive(signal);
}

void release_strip(void* const context) {
  lv_display_flush_ready(static_cast<lv_display_t*>(context));
}

void present_strip(lv_display_t* const display, const lv_area_t* const area,
                   std::uint8_t* const pixels) {
  const driver::Driver& driver = *state_of(display)->driver;
  driver.present(driver.context, {
      .x = static_cast<int>(area->x1),
      .y = static_cast<int>(area->y1),
      .width = static_cast<int>(lv_area_get_width(area)),
      .height = static_cast<int>(lv_area_get_height(area)),
      .pixels = pixels,
      .last = lv_display_flush_is_last(display),
      .release = release_strip,
      .context = display,
  });
}

void attach_presenter(lv_display_t* const display, const driver::Driver& driver) {
  if (driver.present == nullptr) {
    return;
  }
  lv_display_set_flush_cb(display, present_strip);
  lv_display_set_flush_wait_cb(display, nullptr);
}

[[nodiscard]] bool configure_initial_black_screen(lv_display_t* const display) {
  if (!lvgl_port_lock(0)) {
    return false;
  }
  lv_obj_t* const screen = lv_display_get_screen_active(display);
  if (screen == nullptr) {
    lvgl_port_unlock();
    return false;
  }
  lv_obj_set_style_bg_color(screen, lv_color_black(), LV_PART_MAIN);
  lv_obj_set_style_bg_opa(screen, LV_OPA_COVER, LV_PART_MAIN);
  lvgl_port_unlock();
  return refresh_and_wait(display, kInitialFrameTimeoutMs);
}

void release_lvgl(const driver::Driver& selected_driver) {
  if (state.refresh_signal != nullptr) {
    vSemaphoreDelete(state.refresh_signal);
    state.refresh_signal = nullptr;
  }
  (void)lvgl_port_deinit();
  selected_driver.release(selected_driver.context);
}

}

Composition composition(lv_display_t* const display) {
  const DisplayState* const display_state = state_of(display);
  return display_state == nullptr ? Composition{} : display_state->composition;
}

bool rendering_in_progress() {
  const DisplayState* const display_state = active_state.load(std::memory_order_acquire);
  return display_state != nullptr && display_state->rendering.load(std::memory_order_acquire);
}

void restart_frame_mode_choice(lv_display_t* const display) {
  if (display == nullptr || !lvgl_port_lock(0)) {
    return;
  }
  lvgl_port_disp_restart_mode_choice(display);
  lvgl_port_unlock();
}

bool refresh_and_wait(lv_display_t* const display, const std::uint32_t timeout_ms) {
  DisplayState* const display_state = state_of(display);
  if (display_state == nullptr || display_state->refresh_signal == nullptr) {
    return false;
  }
  const SemaphoreHandle_t signal = display_state->refresh_signal;
  (void)xSemaphoreTake(signal, 0);

  if (!lvgl_port_lock(0)) {
    return false;
  }
  lv_display_add_event_cb(display, on_refresh_ready, LV_EVENT_REFR_READY, signal);
  lv_obj_t* const screen = lv_display_get_screen_active(display);
  if (screen == nullptr) {
    lv_display_remove_event_cb_with_user_data(display, on_refresh_ready, signal);
    lvgl_port_unlock();
    return false;
  }
  lv_obj_invalidate(screen);
  if (lvgl_port_task_wake(LVGL_PORT_EVENT_DISPLAY, display) != ESP_OK) {
    lv_display_remove_event_cb_with_user_data(display, on_refresh_ready, signal);
    lvgl_port_unlock();
    return false;
  }
  lvgl_port_unlock();

  const bool refreshed = xSemaphoreTake(signal, pdMS_TO_TICKS(timeout_ms)) == pdTRUE;
  if (!lvgl_port_lock(0)) {
    return false;
  }
  lv_display_remove_event_cb_with_user_data(display, on_refresh_ready, signal);
  lvgl_port_unlock();
  return refreshed;
}

Handle initialize(const driver::Driver& selected_driver, const std::uint8_t panel,
                  const bool turned, const std::uint8_t backlight_percent) {
  if (selected_driver.initialize == nullptr || selected_driver.release == nullptr ||
      selected_driver.on_display_ready == nullptr) {
    ESP_LOGE(kTag, "Board display driver is incomplete");
    return {};
  }
  const driver::Configuration hardware =
      selected_driver.initialize(selected_driver.context, panel, turned);
  if (!driver::succeeded(hardware)) {
    ESP_LOGE(kTag, "Board display driver did not bring its panel up");
    return {};
  }
  const lv_color_format_t color_format = to_lvgl_color_format(hardware.color_format);
  if (color_format == LV_COLOR_FORMAT_UNKNOWN) {
    ESP_LOGE(kTag, "Board display driver asked for an unsupported color format");
    selected_driver.release(selected_driver.context);
    return {};
  }

  lvgl_port_cfg_t lvgl_config = ESP_LVGL_PORT_INIT_CONFIG();
  lvgl_config.task_stack = kLvglTaskStackBytes;
  lvgl_config.task_affinity = kLvglTaskCore;
  lvgl_config.task_max_sleep_ms = kTaskMaxSleepMs;
  lvgl_config.timer_period_ms = kTimerPeriodMs;
  if (lvgl_port_init(&lvgl_config) != ESP_OK) {
    ESP_LOGE(kTag, "LVGL port did not start");
    selected_driver.release(selected_driver.context);
    return {};
  }
  state.refresh_signal = xSemaphoreCreateBinaryStatic(&state.refresh_signal_storage);
  if (state.refresh_signal == nullptr) {
    ESP_LOGE(kTag, "No memory for the refresh signal");
    release_lvgl(selected_driver);
    return {};
  }

  (void)lvgl_port_lock(0);
  lv_display_t* const display = add_port_display(hardware, color_format);
  if (display != nullptr) {
    state.composition = composition_of(hardware);
    state.driver = &selected_driver;
    lv_display_set_user_data(display, &state);
    attach_presenter(display, selected_driver);
  }
  lvgl_port_unlock();
  if (display == nullptr) {
    ESP_LOGE(kTag, "LVGL port refused the panel");
    release_lvgl(selected_driver);
    return {};
  }
  lv_display_add_event_cb(display, on_rendering_started, LV_EVENT_RENDER_START, &state);
  lv_display_add_event_cb(display, on_rendering_finished, LV_EVENT_REFR_READY, &state);
#if PITRIG_DEBUG
  instrumentation::observe(display);
#endif
  if (!configure_initial_black_screen(display)) {
    ESP_LOGE(kTag, "Panel did not present its first frame");
    (void)lvgl_port_remove_disp(display);
    release_lvgl(selected_driver);
    return {};
  }
  selected_driver.on_display_ready(selected_driver.context);
  if (selected_driver.backlight_pin >= 0 &&
      !state.backlight.attach(selected_driver.backlight_pin, backlight_percent)) {
    ESP_LOGW(kTag, "Backlight stays at full brightness");
  }
  active_state.store(&state, std::memory_order_release);
  return Handle{display};
}

bool set_backlight(const std::uint8_t percent) { return state.backlight.set(percent); }

}
