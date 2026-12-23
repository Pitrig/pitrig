#pragma once

#include <cstdint>
#include <span>

#include "esp_log.h"
#include "pitrig_features.hpp"
#include "transport.hpp"
#if PITRIG_DEBUG
#include "debug_read_instrumentation.hpp"
#endif

namespace pitrig::transport {

class LogSilencer final {
 public:
  void silence() {
    const vprintf_like_t replaced = esp_log_set_vprintf(&discard);
    if (replaced != &discard) {
      previous_ = replaced;
    }
  }

  void restore() {
    if (previous_ != nullptr) {
      esp_log_set_vprintf(previous_);
      previous_ = nullptr;
    }
  }

 private:
  static int discard(const char* const format, va_list args) {
    (void)format;
    (void)args;
    return 0;
  }

  vprintf_like_t previous_{};
};

class ReadHandler final {
 public:
  void bind(const DataHandler handler, void* const context) {
    context_ = context;
    handler_ = handler;
  }

  void release() {
    handler_ = nullptr;
    context_ = nullptr;
  }

  [[nodiscard]] bool bound() const { return handler_ != nullptr; }

  void dispatch(const std::span<const std::uint8_t> data) const {
    if (handler_ == nullptr) {
      return;
    }
#if PITRIG_DEBUG
    const instrumentation::HandlerTimer timer;
#endif
    handler_(data, context_);
  }

 private:
  DataHandler handler_{};
  void* context_{};
};

}
