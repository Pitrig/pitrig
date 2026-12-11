#include "telemetry_transport_composition.hpp"

#include "application_configuration.hpp"
#include "board_registry.hpp"
#include "sdkconfig.h"
#if !CONFIG_PITRIG_FACTORY_BOARD_GUITION_JC1060P470C
#include "driver/uart.h"
#include "uart_transport.hpp"
#endif
#if CONFIG_PITRIG_USB_SERIAL_JTAG_FALLBACK
#include "usb_fallback_transport.hpp"
#elif !CONFIG_PITRIG_FACTORY_BOARD_GUITION_ESP32_4848S040
#include "usb_cdc_transport.hpp"
#include "usb_gamepad.hpp"
#endif

namespace pitrig::transport {
namespace {

#if !CONFIG_PITRIG_FACTORY_BOARD_GUITION_JC1060P470C
UartTransport g_uart;
#endif
#if CONFIG_PITRIG_USB_SERIAL_JTAG_FALLBACK
UsbFallbackTransport g_usb;
#elif !CONFIG_PITRIG_FACTORY_BOARD_GUITION_ESP32_4848S040
UsbCdcTransport g_usb;
#endif

}

ITransport* TelemetryComposition::select(
    const board_registry::BoardDefinition& board,
    const configuration::ApplicationConfiguration& configuration) {
  usb_selected_ = false;
  switch (board_registry::telemetry_transport_id(board, configuration)) {
    case configuration::TelemetryTransportId::native_usb_cdc:
#if !CONFIG_PITRIG_FACTORY_BOARD_GUITION_ESP32_4848S040
      usb_selected_ = true;
      return &g_usb;
#else
      break;
#endif
    case configuration::TelemetryTransportId::uart:
#if !CONFIG_PITRIG_FACTORY_BOARD_GUITION_JC1060P470C
      if (g_uart.configure({
              .port = static_cast<uart_port_t>(configuration.telemetry_transport.uart.port),
              .tx_pin = configuration.telemetry_transport.uart.tx_pin,
              .rx_pin = configuration.telemetry_transport.uart.rx_pin,
              .baud_rate = configuration.telemetry_transport.uart.baud_rate,
              .silence_esp_logs = configuration.telemetry_transport.uart.silence_esp_logs,
          })) {
        return &g_uart;
      }
#endif
      break;
    case configuration::TelemetryTransportId::board_default:
      break;
  }
  return nullptr;
}

bool TelemetryComposition::send_gamepad_buttons(const std::uint32_t buttons) {
#if CONFIG_PITRIG_USB_SERIAL_JTAG_FALLBACK || CONFIG_PITRIG_FACTORY_BOARD_GUITION_ESP32_4848S040
  (void)buttons;
  return false;
#else
  return usb_selected_ && usb_gamepad::send({.buttons = buttons});
#endif
}

void TelemetryComposition::silence_logs() {
#if CONFIG_PITRIG_USB_SERIAL_JTAG_FALLBACK
  g_usb.silence_logs();
#elif !CONFIG_PITRIG_FACTORY_BOARD_GUITION_JC1060P470C
  g_uart.silence_logs();
#endif
}

}
