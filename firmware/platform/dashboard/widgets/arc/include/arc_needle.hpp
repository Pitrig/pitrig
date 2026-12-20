#pragma once

#include <cstdint>

#include "arc_widget.hpp"

namespace pitrig::dashboard::arc_widget::needle {

void build(State& state, const Config& config, std::int32_t side, float radius, float sector_start);

void point(State& state, float fraction);

void invalidate(const State& state, float previous_x, float previous_y);

void apply_color(void* context, std::uint32_t rgb);

}
