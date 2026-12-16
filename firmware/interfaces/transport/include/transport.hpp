#pragma once

#include <cstdint>
#include <span>

namespace pitrig::transport {

using DataHandler = void (*)(std::span<const std::uint8_t> data, void* context);

class ITransport {
 public:
  virtual ~ITransport() = default;

  virtual bool start(DataHandler handler, void* context) = 0;
  virtual void stop() = 0;
  [[nodiscard]] virtual bool write(std::span<const std::uint8_t> data) = 0;
  virtual void silence_logs() {}
};

}
