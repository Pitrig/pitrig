#pragma once

#include <array>
#include <cstddef>
#include <cstdint>
#include <span>

#include "application_configuration.hpp"
#include "dashboard_fonts.hpp"
#include "dashboard_layout.hpp"
#include "lvgl.h"
#include "telemetry_types.hpp"
#include "widget_collection.hpp"
#include "widget_frame.hpp"
#include "widget_source_binding.hpp"

namespace pitrig::dashboard::table_widget {

inline constexpr std::size_t kMaximumInstances = configuration::kMaximumTableWidgets;
inline constexpr std::size_t kRows = configuration::kMaximumTableRows;
inline constexpr std::size_t kColumns = configuration::kMaximumTableColumns;
inline constexpr std::size_t kClassColors = 4;
inline constexpr std::size_t kStateColors = 3;

using Config = configuration::TableWidgetConfiguration;

struct RowRead {
  frame::ValueReadCallback read{};
  void* context{};
};

using RowReads = std::array<RowRead, kRows>;

struct Column {
  std::uint8_t cell{};
  std::int32_t x{};
  std::int32_t width{};
  lv_text_align_t align{LV_TEXT_ALIGN_CENTER};
  const lv_font_t* font{};
  std::uint32_t rgb{};
  bool class_fill{};
  std::uint8_t state_cell{};
  std::array<std::uint32_t, kStateColors> state_rgb{};
};

struct Row {
  telemetry::TextValue text{};
  std::uint64_t revision{};
  bool shown{};
};

struct Look {
  std::array<Column, kColumns> columns{};
  std::array<std::uint32_t, kClassColors> class_rgb{};
  std::uint32_t row_rgb{};
  std::uint32_t player_row_rgb{};
  std::uint32_t player_text_rgb{};
  std::int32_t row_height{};
  std::int32_t row_gap{};
  std::uint8_t column_count{};
  std::uint8_t player_cell{};
  std::uint8_t class_cell{};
};

struct State {
  frame::Painter painter{};
  lv_obj_t* container{};
  lv_obj_t* body{};
  Look look{};
  RowReads reads{};
  std::array<Row, kRows> rows{};
  std::uint8_t row_count{};
};

class Binder final {
 public:
  [[nodiscard]] bool bind(std::span<const Config> configurations,
                          const telemetry::ITelemetryRegistry& registry,
                          const telemetry::ITelemetryReader& telemetry,
                          const frame::ModifierReaders& modifier_readers);
  [[nodiscard]] std::span<const frame::ValueBinding> bindings() const {
    return frames_.bindings();
  }
  [[nodiscard]] const RowReads& rows(std::size_t index) const { return rows_[index]; }

 private:
  frame::ConditionBinder<Config, kMaximumInstances> frames_{};
  std::array<std::array<frame::SourceContext, kRows>, kMaximumInstances> contexts_{};
  std::array<RowReads, kMaximumInstances> rows_{};
};

class Collection final : public frame::Collection<Collection, State, kMaximumInstances> {
 public:
  using Base = frame::Collection<Collection, State, kMaximumInstances>;

  [[nodiscard]] bool create(const Layout& layout, std::span<const Config> configurations,
                            std::span<const frame::ValueBinding> bindings,
                            const fonts::Registry& fonts, const Binder& binder);
  [[nodiscard]] bool recreate(std::size_t index, const Layout& layout, const Config& configuration,
                              const frame::ValueBinding& binding, const fonts::Registry& fonts,
                              const Binder& binder);

 private:
  friend Base;

  void render_state(State& state);
  [[nodiscard]] bool build(State& state, const Layout& layout, const Config& configuration,
                           const frame::ValueBinding& binding, const fonts::Registry& fonts,
                           const RowReads& reads);
};

void draw_rows(lv_event_t* event);

}
