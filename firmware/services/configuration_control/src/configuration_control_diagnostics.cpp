#include "configuration_control.hpp"
#include "control_protocol_generated.hpp"
#include "pitrig_features.hpp"

#if PITRIG_DEBUG
#include "debug_diagnostics.hpp"
#endif

namespace pitrig::configuration {

void ConfigurationControl::send_diagnostics() {
#if PITRIG_DEBUG
  (void)write_reply(io_buffer_.first(debug::diagnostics::write_line(io_buffer_)));
#else
  (void)send_text(PITRIG_CONTROL_PREFIX "ERR:unsupported\n");
#endif
}

}
