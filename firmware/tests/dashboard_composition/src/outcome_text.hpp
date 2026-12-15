#pragma once

#include <sstream>
#include <string>

#include "configuration_json.hpp"

namespace pitrig::host {

[[nodiscard]] inline std::string failure_text(const configuration::ValidationFailure& failure) {
  std::ostringstream text;
  text << configuration::validation_error_name(failure.error) << " screen=" << failure.screen_index
       << " widget=" << failure.widget_index << " path=" << failure.path.data();
  return text.str();
}

}
