#pragma once

#include <cstddef>
#include <cstdint>

namespace pitrig::configuration {

[[nodiscard]] constexpr bool screen_in_loop(const std::uint32_t mask, const std::size_t index) {
  return index < 32U && ((mask >> index) & 1U) != 0;
}

[[nodiscard]] constexpr std::size_t next_screen_in_loop(const std::uint32_t mask,
                                                        const std::size_t count,
                                                        const std::size_t from, const int delta,
                                                        const bool wrap) {
  for (std::size_t moved = 1; moved < count; ++moved) {
    if (!wrap && (delta > 0 ? from + moved >= count : moved > from)) {
      return from;
    }
    const std::size_t next = delta > 0 ? (from + moved) % count : (from + count - moved) % count;
    if (screen_in_loop(mask, next)) {
      return next;
    }
  }
  return from;
}

}
