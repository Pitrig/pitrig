#pragma once

#include "display_handle.hpp"
#include "input_driver.hpp"

namespace pitrig::input {

[[nodiscard]] bool initialize(const driver::Driver& driver, display::Handle screen, bool turned);

}
