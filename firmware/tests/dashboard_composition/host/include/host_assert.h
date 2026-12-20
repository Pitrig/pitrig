#pragma once

#include <stdio.h>
#include <stdlib.h>

static inline void host_lvgl_assert(const char* file, int line) {
  fprintf(stderr, "LVGL assert at %s:%d\n", file, line);
  fflush(stderr);
  abort();
}

#define LV_ASSERT_HANDLER host_lvgl_assert(__FILE__, __LINE__);
