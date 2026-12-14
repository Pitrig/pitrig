#pragma once

#include <cstddef>
#include <cstdint>

#define MALLOC_CAP_8BIT (1 << 2)
#define MALLOC_CAP_SPIRAM (1 << 10)

void* heap_caps_malloc(std::size_t size, std::uint32_t caps);
void heap_caps_free(void* pointer);
