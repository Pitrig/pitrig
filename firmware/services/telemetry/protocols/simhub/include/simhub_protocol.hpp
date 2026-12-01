#pragma once

#include <cstdint>
#include <span>

#include "telemetry_protocol.hpp"
#include "telemetry_registry.hpp"

namespace pitrig::protocols {

class SimHubProtocol final : public telemetry::IProtocol {
 public:
  explicit SimHubProtocol(const telemetry::ITelemetryRegistry& registry) : registry_(registry) {}

  void consume_line(std::span<const std::uint8_t> line, telemetry::UpdateHandler handler,
                    void* context) override;

 private:
  const telemetry::ITelemetryRegistry& registry_;
};

}
