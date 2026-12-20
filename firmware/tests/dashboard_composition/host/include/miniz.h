#pragma once

#include <stddef.h>
#include <stdint.h>

#define TINFL_FLAG_PARSE_ZLIB_HEADER 1
#define TINFL_FLAG_HAS_MORE_INPUT 2
#define TINFL_FLAG_USING_NON_WRAPPING_OUTPUT_BUF 4
#define TINFL_FLAG_COMPUTE_ADLER32 8

typedef enum {
  TINFL_STATUS_FAILED_CANNOT_MAKE_PROGRESS = -4,
  TINFL_STATUS_BAD_PARAM = -3,
  TINFL_STATUS_ADLER32_MISMATCH = -2,
  TINFL_STATUS_FAILED = -1,
  TINFL_STATUS_DONE = 0,
  TINFL_STATUS_NEEDS_MORE_INPUT = 1,
  TINFL_STATUS_HAS_MORE_OUTPUT = 2
} tinfl_status;

typedef struct {
  uint32_t state;
} tinfl_decompressor;

#define tinfl_init(decompressor) ((decompressor)->state = 0)

#ifdef __cplusplus
extern "C" {
#endif

tinfl_status tinfl_decompress(tinfl_decompressor* decompressor, const uint8_t* input,
                              size_t* input_size, uint8_t* output_start, uint8_t* output_next,
                              size_t* output_size, uint32_t flags);

#ifdef __cplusplus
}
#endif
