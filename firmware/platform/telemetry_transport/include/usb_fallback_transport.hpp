#pragma once

#include <variant>

#include "transport.hpp"
#include "usb_cdc_transport.hpp"
#include "usb_serial_jtag_transport.hpp"

namespace pitrig::transport {

class UsbFallbackTransport final : public ITransport {
 public:
  bool start(DataHandler handler, void* context) override;
  void stop() override;
  bool write(std::span<const std::uint8_t> data) override;

  void silence_logs() override;

 private:
  [[nodiscard]] ITransport* active();

  std::variant<std::monostate, UsbCdcTransport, UsbSerialJtagTransport> port_;
};

}
