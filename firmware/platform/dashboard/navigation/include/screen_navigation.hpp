#pragma once

#include <array>
#include <cstddef>
#include <cstdint>
#include <span>

#include "application_configuration.hpp"
#include "lvgl_types.hpp"

namespace pitrig::dashboard::navigation {

struct LayerView {
  lv_obj_t* root{};
  std::uint32_t screens{};
  std::array<std::int16_t, configuration::kMaximumScreens> x{};
  std::array<std::int16_t, configuration::kMaximumScreens> y{};
};

class Controller final {
 public:
  Controller() = default;
  ~Controller();
  Controller(const Controller&) = delete;
  Controller& operator=(const Controller&) = delete;

  using ScreenShown = void (*)(void* context);

  void attach(std::span<lv_obj_t* const> screens);

  void set_screen_shown(ScreenShown callback, void* context);

  [[nodiscard]] bool add_action(lv_obj_t* object, configuration::WidgetActionType type,
                                std::uint8_t target);

  void set_transition(configuration::ScreenTransition transition);

  void set_layers(std::span<const LayerView> layers);

  void detach();

  void clear_actions();

  void step(int delta, bool wrap = true);
  void show(std::size_t index);
  [[nodiscard]] std::size_t active() const { return active_; }
  [[nodiscard]] bool attached() const { return !screens_.empty(); }
  void set_loop(std::uint32_t mask) { loop_mask_ = mask; }

 private:
  [[nodiscard]] bool in_loop(std::size_t index) const { return ((loop_mask_ >> index) & 1U) != 0; }

  struct Binding {
    Controller* controller{};
    lv_obj_t* object{};
    configuration::WidgetActionType type{};
    std::uint8_t target{};
  };

  enum class SyncPhase : std::uint8_t {
    idle,
    transitioning,
    settling,
  };

  static void on_gesture(lv_event_t* event);
  static void on_action(lv_event_t* event);
  static void on_screen_loaded(lv_event_t* event);
  static void on_refresh_ready(lv_event_t* event);
  void begin_tear_free();
  void end_tear_free();
  void load(std::size_t index, bool forward);
  void show_layers(std::size_t index) const;
  void release_layers();

  std::span<lv_obj_t* const> screens_{};
  std::uint32_t loop_mask_{~0U};
  std::size_t active_{};
  ScreenShown screen_shown_{};
  void* screen_shown_context_{};
  lv_display_t* display_{};
  SyncPhase sync_phase_{SyncPhase::idle};
  configuration::ScreenTransition transition_{configuration::ScreenTransition::slide};
  std::array<Binding, configuration::kMaximumActions> actions_{};
  std::size_t action_count_{};
  std::array<LayerView, configuration::kMaximumSharedLayers> layers_{};
  std::size_t layer_count_{};
};

}
