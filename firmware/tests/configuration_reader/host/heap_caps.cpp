#include <cstdlib>

#include "esp_heap_caps.h"

void* heap_caps_malloc(const std::size_t size, std::uint32_t) { return std::malloc(size); }

void heap_caps_free(void* const pointer) { std::free(pointer); }
