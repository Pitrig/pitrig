#pragma once

#include <cstddef>
#include <cstdint>
#include <span>

namespace pitrig::debug::diagnostics {

[[nodiscard]] std::size_t write_line(std::span<std::uint8_t> out);

}
