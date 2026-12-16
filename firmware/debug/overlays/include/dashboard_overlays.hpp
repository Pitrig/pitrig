#pragma once

#include "fps_overlay_widget.hpp"
#include "performance_overlay_widget.hpp"

namespace pitrig::dashboard::overlays {

struct Views {
  performance_overlay_widget::View performance;
  fps_overlay_widget::View fps;
};

void create(Views& views, lv_display_t* display);

void destroy(Views& views);

}
