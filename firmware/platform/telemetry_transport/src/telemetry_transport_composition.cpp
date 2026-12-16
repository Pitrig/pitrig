#include "telemetry_transport_composition.hpp"

#include "application_configuration.hpp"
#include "board_registry.hpp"
#if !CONFIG_PITRIG_FACTORY_BOARD_GUITION_JC1060P470C
#include "driver/uart.h"
#endif
#if !CONFIG_PITRIG_USB_SERIAL_JTAG_FALLBACK && !CONFIG_PITRIG_FACTORY_BOARD_GUITION_ESP32_4848S040
#include "usb_gamepad.hpp"
#endif

namespace pitrig::transport {

ITransport* TelemetryComposition::select(
    const board_registry::BoardDefinition& board,
    const configuration::ApplicationConfiguration& configuration) {
  slot_.emplace<std::monostate>();
  switch (board_registry::telemetry_transport_id(board, configuration)) {
    case configuration::TelemetryTransportId::native_usb_cdc:
      return board.validation.native_usb_cdc_supported ? select_native_usb() : nullptr;
    case configuration::TelemetryTransportId::uart:
      return board.validation.uart_supported
                 ? select_uart(configuration.telemetry_transport.uart)
                 : nullptr;
    case configuration::TelemetryTransportId::board_default:
      break;
  }
  return nullptr;
}

ITransport* TelemetryComposition::select_native_usb() {
#if CONFIG_PITRIG_USB_SERIAL_JTAG_FALLBACK || !CONFIG_PITRIG_FACTORY_BOARD_GUITION_ESP32_4848S040
  return &slot_.emplace<NativeUsbTransport>();
#else
  return nullptr;
#endif
}

ITransport* TelemetryComposition::select_uart(
    const configuration::UartTelemetryConfiguration& uart) {
#if !CONFIG_PITRIG_FACTORY_BOARD_GUITION_JC1060P470C
  UartTransport& transport = slot_.emplace<UartTransport>();
  if (transport.configure({
          .port = static_cast<uart_port_t>(uart.port),
          .tx_pin = uart.tx_pin,
          .rx_pin = uart.rx_pin,
          .baud_rate = uart.baud_rate,
          .silence_esp_logs = uart.silence_esp_logs,
      })) {
    return &transport;
  }
  slot_.emplace<std::monostate>();
#else
  (void)uart;
#endif
  return nullptr;
}

bool TelemetryComposition::send_gamepad_buttons(const std::uint32_t buttons) {
#if CONFIG_PITRIG_USB_SERIAL_JTAG_FALLBACK || CONFIG_PITRIG_FACTORY_BOARD_GUITION_ESP32_4848S040
  (void)buttons;
  return false;
#else
  return std::holds_alternative<UsbCdcTransport>(slot_) && usb_gamepad::send({.buttons = buttons});
#endif
}

}
