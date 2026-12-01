#pragma once

#include "telemetry_types.hpp"

namespace pitrig::telemetry {

[[nodiscard]] TelemetryRead derive(const SlotAssignment& assignment, Handle handle,
                                   const TelemetryRead& source);

}
