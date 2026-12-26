#include <string_view>

#include "application.hpp"
#include "dashboard_composition.hpp"
#include "esp_app_desc.h"

namespace pitrig {

bool offer_firmware(const std::string_view version, void* const context) {
  return dashboard_composition::show_update_notice(static_cast<Application*>(context)->display,
                                                   version, esp_app_get_description()->version);
}

}
