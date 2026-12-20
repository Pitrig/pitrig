#pragma once

#include <atomic>
#include <cstdint>

struct esp_timer;

namespace pitrig::input::driver {
struct Driver;
}

namespace pitrig::keys {

class Keys final {
 public:
  using Listener = bool (*)(std::uint32_t held, void* context);

  Keys() = default;
  ~Keys();
  Keys(const Keys&) = delete;
  Keys& operator=(const Keys&) = delete;

  [[nodiscard]] bool start(const input::driver::Driver& driver, bool turned, Listener listener,
                           void* context);
  [[nodiscard]] std::uint32_t held() const { return held_.load(std::memory_order_relaxed); }

 private:
  static void tick(void* context);
  void sample();

  std::uint32_t (*read_)(void*, bool){};
  void* read_context_{};
  Listener listener_{};
  void* context_{};
  esp_timer* timer_{};
  std::uint32_t seen_{};
  std::uint32_t delivered_{};
  bool turned_{};
  std::atomic<std::uint32_t> held_{};
};

}
