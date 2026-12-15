#pragma once

#include <stdbool.h>
#include <stdint.h>

#include "esp_err.h"
#include "lvgl.h"

typedef enum {
  LVGL_PORT_EVENT_DISPLAY = 1,
  LVGL_PORT_EVENT_TOUCH = 2,
  LVGL_PORT_EVENT_USER = 128
} lvgl_port_event_type_t;

#ifdef __cplusplus
extern "C" {
#endif

bool lvgl_port_lock(uint32_t timeout_ms);
void lvgl_port_unlock(void);
void lvgl_port_disp_note_feed_line(void);
esp_err_t lvgl_port_disp_set_tear_free(lv_display_t* display, bool tear_free);
esp_err_t lvgl_port_task_wake(lvgl_port_event_type_t event, void* parameter);

#ifdef __cplusplus
}
#endif
