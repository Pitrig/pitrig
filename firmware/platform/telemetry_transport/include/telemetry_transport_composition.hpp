#pragma once

#include <cstdint>
#include <variant>

#include "sdkconfig.h"
#include "transport.hpp"
#if !CONFIG_PITRIG_FACTORY_BOARD_GUITION_JC1060P470C
#include "uart_transport.hpp"
#endif
#if CONFIG_PITRIG_USB_SERIAL_JTAG_FALLBACK
#include "usb_fallback_transport.hpp"
#elif !CONFIG_PITRIG_FACTORY_BOARD_GUITION_ESP32_4848S040
#include "usb_cdc_transport.hpp"
#endif

namespace pitrig::board_registry {
struct BoardDefinition;
}

namespace pitrig::configuration {
struct ApplicationConfiguration;
struct UartTelemetryConfiguration;
}

namespace pitrig::transport {

#if CONFIG_PITRIG_USB_SERIAL_JTAG_FALLBACK
using NativeUsbTransport = UsbFallbackTransport;
#elif !CONFIG_PITRIG_FACTORY_BOARD_GUITION_ESP32_4848S040
using NativeUsbTransport = UsbCdcTransport;
#endif

#if CONFIG_PITRIG_FACTORY_BOARD_GUITION_JC1060P470C
using TransportSlot = std::variant<std::monostate, NativeUsbTransport>;
#elif CONFIG_PITRIG_FACTORY_BOARD_GUITION_ESP32_4848S040
using TransportSlot = std::variant<std::monostate, UartTransport>;
#else
using TransportSlot = std::variant<std::monostate, UartTransport, NativeUsbTransport>;
#endif

class TelemetryComposition final {
 public:
  [[nodiscard]] ITransport* select(const board_registry::BoardDefinition& board,
                                   const configuration::ApplicationConfiguration& configuration);

  [[nodiscard]] bool send_gamepad_buttons(std::uint32_t buttons);

 private:
  [[nodiscard]] ITransport* select_native_usb();
  [[nodiscard]] ITransport* select_uart(const configuration::UartTelemetryConfiguration& uart);

  TransportSlot slot_;
};

}
