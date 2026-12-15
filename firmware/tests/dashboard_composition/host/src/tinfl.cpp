#include <cstring>

#include "miniz.h"
#include "src/libs/lodepng/lodepng.h"

extern "C" tinfl_status tinfl_decompress(tinfl_decompressor*, const uint8_t* const input,
                                         size_t* const input_size, uint8_t*,
                                         uint8_t* const output_next, size_t* const output_size,
                                         const uint32_t flags) {
  if ((flags & TINFL_FLAG_USING_NON_WRAPPING_OUTPUT_BUF) == 0) {
    return TINFL_STATUS_BAD_PARAM;
  }
  unsigned char* inflated = nullptr;
  size_t inflated_size = 0;
  const unsigned error =
      (flags & TINFL_FLAG_PARSE_ZLIB_HEADER) != 0
          ? lodepng_zlib_decompress(&inflated, &inflated_size, input, *input_size,
                                    &lodepng_default_decompress_settings)
          : lodepng_inflate(&inflated, &inflated_size, input, *input_size,
                            &lodepng_default_decompress_settings);
  const bool fits = error == 0 && inflated_size <= *output_size;
  if (fits) {
    std::memcpy(output_next, inflated, inflated_size);
    *output_size = inflated_size;
  }
  lv_free(inflated);
  if (fits) {
    return TINFL_STATUS_DONE;
  }
  return error == 0 ? TINFL_STATUS_HAS_MORE_OUTPUT : TINFL_STATUS_FAILED;
}
