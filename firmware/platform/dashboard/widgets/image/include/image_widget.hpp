#pragma once

#include <array>
#include <cstddef>
#include <cstdint>
#include <span>

#include "application_configuration.hpp"
#include "dashboard_fonts.hpp"
#include "dashboard_images.hpp"
#include "dashboard_layout.hpp"
#include "lvgl_types.hpp"
#include "widget_collection.hpp"
#include "widget_frame.hpp"

namespace pitrig::dashboard::image_widget {

inline constexpr std::size_t kMaximumInstances = configuration::kMaximumImageWidgets;

using Config = configuration::ImageWidgetConfiguration;

[[nodiscard]] bool plays_frames(const Config& config, std::size_t frame_count);

struct State {
  frame::Painter painter{};
  lv_obj_t* container{};
  lv_obj_t* image{};
  lv_image_dsc_t descriptor{};
  const std::uint8_t* frames{};
  std::size_t frame_stride{};
  std::size_t frame_count{1};
  std::uint32_t frame_ms{};
  bool playing{};
  frame::ValueReadCallback frame_read{};
  void* frame_context{};
  std::size_t authored_frame{};
  std::size_t rendered_frame{};
  std::uint64_t rendered_revision{};
  bool rendered_available{};
  bool initialized{};
  std::uint32_t authored_color{};
  std::uint8_t authored_opa{};
  std::uint8_t rule_opa{};
  bool tinted{};
};

class Binder final {
 public:
  [[nodiscard]] bool bind(std::span<const Config> configurations,
                          const telemetry::ITelemetryRegistry& registry,
                          const telemetry::ITelemetryReader& telemetry,
                          const frame::ModifierReaders& modifier_readers);

  [[nodiscard]] std::span<const frame::ValueBinding> bindings() const {
    return {bindings_.data(), count_};
  }

 private:
  std::array<frame::SourceContext, kMaximumInstances> frame_contexts_{};
  std::array<frame::SourceContext, kMaximumInstances> condition_contexts_{};
  std::array<frame::SourceContext, kMaximumInstances> caption_contexts_{};
  std::array<frame::ValueBinding, kMaximumInstances> bindings_{};
  std::size_t count_{};
};

class Collection final : public frame::Collection<Collection, State, kMaximumInstances> {
 public:
  [[nodiscard]] bool create(const Layout& layout, std::span<const Config> configurations,
                            std::span<const frame::ValueBinding> bindings,
                            const fonts::Registry& fonts, const images::Registry& images);
  [[nodiscard]] bool recreate(std::size_t index, const Layout& layout, const Config& configuration,
                              const frame::ValueBinding& binding, const fonts::Registry& fonts,
                              const images::Registry& images);

 private:
  friend frame::Collection<Collection, State, kMaximumInstances>;

  [[nodiscard]] bool build(State& state, const Layout& layout, const Config& configuration,
                           const frame::ValueBinding& binding, const fonts::Registry& fonts,
                           const images::Registry& images);
  void render_state(State& state);
};

}
