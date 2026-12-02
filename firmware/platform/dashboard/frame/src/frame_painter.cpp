#include "lvgl.h"
#include "value_conditions.hpp"
#include "value_text.hpp"
#include "widget_frame.hpp"

namespace pitrig::dashboard::frame {
namespace {

void draw_caption_mask(lv_event_t* const event) {
  auto* const painter = static_cast<Painter*>(lv_event_get_user_data(event));
  lv_layer_t* const layer = lv_event_get_layer(event);
  if (painter == nullptr || layer == nullptr) {
    return;
  }
  painter->paint_caption_mask(layer);
}

}

void Painter::configure(const Config& config, const Box& box, const std::uint32_t content_color,
                        const ApplyContentColor apply_color, void* const color_context) {
  box_ = box;
  attachment_count_ = 0;
  if (box.caption != nullptr && attachment_count_ < attachments_.size()) {
    attachments_[attachment_count_++] = box.caption;
  }
  caption_mask_rgb_ = box.caption_mask.rgb;
  config_ = &config;
  const bool masks = box.caption_mask.present ||
                     (box.caption != nullptr && box.caption_layout.border_gap &&
                      box.caption_layout.border_width > 0);
  if (masks && box.container != nullptr) {
    lv_obj_add_event_cb(box.container, &draw_caption_mask, LV_EVENT_DRAW_POST_END, this);
  }
  apply_color_ = apply_color;
  color_context_ = color_context;
  static_style_ = {
      .color = content_color,
      .background_color = config.background_color,
      .border_color = config.border.color,
      .title_color = config.title.color,
      .blink_ms = 0,
      .hidden = false,
  };
  applied_style_ = static_style_;
  blink_visible_ = true;
  visible_ = true;
  const auto show = [](lv_obj_t* const object) {
    if (object != nullptr) {
      lv_obj_set_hidden(object, false);
    }
  };
  show(box.container);
  for (std::size_t index = 0; index < attachment_count_; ++index) {
    show(attachments_[index]);
  }
}

void Painter::bind(const ValueReadCallback read, void* const context) {
  read_ = read;
  read_context_ = context;
  evaluated_ = false;
}

void Painter::release() {
  if (box_.caption != nullptr) {
    lv_obj_delete(box_.caption);
  }
  *this = Painter{};
}

void Painter::follow(const std::uintptr_t from, const std::uintptr_t to, const std::size_t size) {
  follow_pointer(config_, from, to, size);
}

std::span<const configuration::WidgetCondition> Painter::conditions() const {
  if (config_ == nullptr) {
    return {};
  }
  return {config_->conditions.data(),
          std::min<std::size_t>(config_->condition_count, config_->conditions.size())};
}

std::span<const configuration::ColorStop> Painter::ramp_stops() const {
  if (config_ == nullptr) {
    return {};
  }
  return {config_->color_ramp.stops.data(),
          std::min<std::size_t>(config_->color_ramp.stop_count, config_->color_ramp.stops.size())};
}

void Painter::paint_caption_mask(lv_layer_t* const layer) const {
  const CaptionMask& mask = box_.caption_mask;
  if (!mask.present || box_.container == nullptr) {
    return;
  }
  lv_area_t coords{};
  lv_obj_get_coords(box_.container, &coords);
  lv_draw_rect_dsc_t dsc{};
  lv_draw_rect_dsc_init(&dsc);
  dsc.bg_color = lv_color_hex(mask.rgb);
  dsc.bg_opa = LV_OPA_COVER;
  const lv_area_t area = {coords.x1 + mask.x, coords.y1 + mask.y,
                          coords.x1 + mask.x + mask.width - 1,
                          coords.y1 + mask.y + mask.height - 1};
  lv_draw_rect(layer, &dsc, &area);
}

void Painter::render() {
  render_caption();
  const telemetry::TelemetryRead value =
      read_ != nullptr ? read_(read_context_) : telemetry::TelemetryRead{};
  bool changed = false;
  if (read_ != nullptr) {
    changed = !evaluated_ || value.revision != rendered_revision_ ||
              value.available != rendered_available_;
    evaluated_ = true;
    rendered_revision_ = value.revision;
    rendered_available_ = value.available;
  }
  if (changed || holding_ || applied_style_.blink_ms != 0) {
    evaluate(value);
  }
  apply_blink();
}

void Painter::evaluate(const telemetry::TelemetryRead& value) {
  const std::span<const configuration::WidgetCondition> rules = conditions();
  if (rules.empty() && ramp_stops().size() < 2) {
    return;
  }
  const conditions::Watched watched = conditions::watch(value);
  conditions::Resolution resolution = conditions::resolve(rules, watched, ramped(watched.number));
  if (resolution.matched) {
    held_style_ = resolution.style;
    hold_ms_ = resolution.hold_ms;
    hold_started_ = lv_tick_get();
    holding_ = resolution.hold_ms > 0;
  } else if (holding_ && lv_tick_elaps(hold_started_) < hold_ms_) {
    resolution.style = held_style_;
  } else {
    holding_ = false;
  }
  apply_style(resolution.style);
}

conditions::ResolvedStyle Painter::ramped(const std::optional<double> value) const {
  conditions::ResolvedStyle style = static_style_;
  const std::optional<std::uint32_t> color =
      conditions::ramp_color(ramp_stops(), value);
  if (!color.has_value()) {
    return style;
  }
  switch (config_->color_ramp.target) {
    case configuration::ColorRampTarget::content:
      style.color = *color;
      break;
    case configuration::ColorRampTarget::background:
      style.background_color = *color;
      break;
    case configuration::ColorRampTarget::border:
      style.border_color = *color;
      break;
  }
  return style;
}

void Painter::apply_style(const conditions::ResolvedStyle& style) {
  if (style == applied_style_ || box_.container == nullptr) {
    return;
  }
  if (style.color != applied_style_.color && apply_color_ != nullptr) {
    apply_color_(color_context_, style.color);
  }
  conditions::ResolvedStyle recoloured = applied_style_;
  recoloured.color = style.color;
  if (content_self_invalidating_ && recoloured == style) {
    applied_style_ = style;
    return;
  }
  if (style.background_color != applied_style_.background_color) {
    const bool painted = style.background_color != configuration::kTransparentColor;
    lv_obj_t* const filled =
        box_.background_fill != nullptr ? box_.background_fill : box_.container;
    if (painted) {
      lv_obj_set_style_bg_color(filled, lv_color_hex(style.background_color), LV_PART_MAIN);
    }
    lv_obj_set_style_bg_opa(filled, configuration::color_alpha(style.background_color),
                            LV_PART_MAIN);
    if (box_.caption_mask.present && box_.background_fill == nullptr) {
      box_.caption_mask.rgb = painted ? style.background_color : caption_mask_rgb_;
    }
  }
  if (style.border_color != applied_style_.border_color) {
    lv_obj_set_style_border_color(box_.container, lv_color_hex(style.border_color), LV_PART_MAIN);
    if (lv_obj_get_style_border_width(box_.container, LV_PART_MAIN) != 0) {
      lv_obj_set_style_border_opa(box_.container, configuration::color_alpha(style.border_color),
                                  LV_PART_MAIN);
    }
  }
  if (style.title_color != applied_style_.title_color && box_.caption != nullptr) {
    lv_obj_set_style_text_color(box_.caption, lv_color_hex(style.title_color), LV_PART_MAIN);
    lv_obj_set_style_text_opa(box_.caption, configuration::color_alpha(style.title_color),
                              LV_PART_MAIN);
  }
  if (style.blink_ms != applied_style_.blink_ms) {
    blink_started_ = lv_tick_get();
    blink_visible_ = true;
  }
  applied_style_ = style;
  apply_visibility();
  lv_obj_invalidate(box_.container);
  for (std::size_t index = 0; index < attachment_count_; ++index) {
    if (attachments_[index] != nullptr) {
      lv_obj_invalidate(attachments_[index]);
    }
  }
}

void Painter::apply_blink() {
  const std::uint32_t period = applied_style_.blink_ms;
  const bool phase = period == 0 || (lv_tick_elaps(blink_started_) % period) < period / 2U;
  if (phase == blink_visible_) {
    return;
  }
  blink_visible_ = phase;
  apply_visibility();
}

void Painter::apply_visibility() {
  const bool visible = !applied_style_.hidden && blink_visible_;
  if (visible == visible_ || box_.container == nullptr) {
    return;
  }
  visible_ = visible;
  const auto set = [visible](lv_obj_t* const object) {
    if (object == nullptr) {
      return;
    }
    lv_obj_set_hidden(object, !visible);
  };
  set(box_.container);
  for (std::size_t index = 0; index < attachment_count_; ++index) {
    set(attachments_[index]);
  }
}

}
