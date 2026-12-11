#pragma once

#include <cstdint>

#include "transport.hpp"

namespace pitrig::board_registry {
struct BoardDefinition;
}

namespace pitrig::configuration {
struct ApplicationConfiguration;
}

namespace pitrig::transport {

class TelemetryComposition final {
 public:
  [[nodiscard]] ITransport* select(const board_registry::BoardDefinition& board,
                                   const configuration::ApplicationConfiguration& configuration);

  void silence_logs();

  [[nodiscard]] bool send_gamepad_buttons(std::uint32_t buttons);

 private:
  bool usb_selected_{};
};

}
