#include "widget_slots.hpp"

#include <cmath>
#include <optional>

#include "lvgl.h"
#include "value_conditions.hpp"
#include "widget_collection.hpp"

namespace pitrig::dashboard::slots {
namespace {

constexpr std::uint32_t kEvaluationPeriodMs = LV_DEF_REFR_PERIOD;

}

Controller::~Controller() { clear(); }

bool Controller::add(lv_obj_t* const container, const std::span<lv_obj_t* const> pages,
                     const configuration::SlotWidgetConfiguration& config,
                     const std::uint8_t index, const telemetry::ITelemetryRegistry& registry,
                     const telemetry::ITelemetryReader& telemetry,
                     const frame::ModifierReaders& modifier_readers) {
  const std::size_t page_count =
      config.page_count < pages.size() ? config.page_count : pages.size();
  if (container == nullptr || count_ >= slots_.size() || page_count == 0 ||
      page_count_ + page_count > pages_.size()) {
    return false;
  }

  Slot& slot = slots_[count_];
  slot = {};
  slot.container = container;
  slot.index = index;
  slot.first_page = static_cast<std::uint8_t>(page_count_);
  slot.loop_page = kNoPage;
  slot.home_after_ms = config.home_after_ms;
  slot.touched = lv_tick_get();

  for (std::size_t offset = 0; offset < page_count; ++offset) {
    const configuration::SlotPageConfiguration& source = config.pages[offset];
    if (pages[offset] == nullptr) {
      return false;
    }
    Page& page = pages_[page_count_ + offset];
    page = {};
    page.object = pages[offset];
    frame::mark_page(page.object);
    page.in_loop = source.in_loop;
    page.loop_while = source.loop_while;
    page.trigger = source.trigger;
    page.duration_ms = source.duration_ms;
    page.duration_from = source.duration_from;
    page.change_step = source.change_step;
    page.dismiss = source.dismiss;
    page.dismiss_ms = source.dismiss_ms;
    page.condition_count = static_cast<std::uint8_t>(
        source.condition_count > source.conditions.size() ? source.conditions.size()
                                                          : source.condition_count);
    for (std::size_t rule = 0; rule < page.condition_count; ++rule) {
      page.conditions[rule] = source.conditions[rule];
    }

    if (page.trigger != configuration::SlotTrigger::none || page.loop_while) {
      bool fast_updates{};
      if (!frame::bind_source(configuration::value_binding_view(source.source.binding),
                              source.source.modifier_count, source.source.modifiers, registry,
                              telemetry, modifier_readers, nullptr, page.source, page.read,
                              page.read_context, fast_updates)) {
        page = {};
        return false;
      }
    }
    if (page.in_loop && !page.loop_while && slot.loop_page == kNoPage) {
      slot.loop_page = static_cast<std::uint8_t>(page_count_ + offset);
    }
  }

  if (slot.loop_page == kNoPage) {
    slot.loop_page = slot.first_page;
  }
  slot.home_page = slot.loop_page;
  slot.page_count = static_cast<std::uint8_t>(page_count);
  page_count_ += page_count;
  ++count_;
  return true;
}

bool Controller::start() {
  bool watches_telemetry = false;
  for (std::size_t index = 0; index < count_; ++index) {
    lv_obj_set_clickable(slots_[index].container, true);
    lv_obj_add_event_cb(slots_[index].container, on_click, LV_EVENT_CLICKED, this);
    watches_telemetry = watches_telemetry || slots_[index].home_after_ms != 0;
  }
  for (std::size_t index = 0; index < page_count_; ++index) {
    watches_telemetry = watches_telemetry || pages_[index].read != nullptr;
  }
  refresh(false);
  if (!watches_telemetry) {
    return true;
  }
  timer_ = lv_timer_create(evaluate, kEvaluationPeriodMs, this);
  return timer_ != nullptr;
}

void Controller::clear() {
  if (timer_ != nullptr) {
    lv_timer_delete(timer_);
    timer_ = nullptr;
  }
  for (std::size_t index = 0; index < count_; ++index) {
    lv_obj_t* const container = slots_[index].container;
    if (container == nullptr) {
      continue;
    }
    (void)lv_obj_remove_event_cb_with_user_data(container, on_click, this);
    lv_obj_set_clickable(container, false);
  }
  count_ = 0;
  page_count_ = 0;
  slots_ = {};
  pages_ = {};
}

void Controller::wake() { refresh(false); }

void Controller::set_page_shown(const PageShown callback, void* const context) {
  page_shown_ = callback;
  page_shown_context_ = context;
}

void Controller::evaluate(lv_timer_t* const timer) {
  auto* const controller = static_cast<Controller*>(lv_timer_get_user_data(timer));
  if (controller != nullptr) {
    controller->return_home();
    controller->refresh(true);
  }
}

void Controller::on_click(lv_event_t* const event) {
  const lv_indev_t* const indev = lv_indev_active();
  if (indev != nullptr && lv_indev_get_gesture_dir(indev) != LV_DIR_NONE) {
    return;
  }
  auto* const controller = static_cast<Controller*>(lv_event_get_user_data(event));
  const lv_obj_t* const target = lv_event_get_current_target_obj(event);
  if (controller == nullptr || target == nullptr) {
    return;
  }
  for (std::size_t index = 0; index < controller->count_; ++index) {
    if (controller->slots_[index].container == target) {
      controller->slots_[index].touched = lv_tick_get();
      controller->advance(index);
      controller->refresh(false);
      return;
    }
  }
}

void Controller::advance(const std::size_t index) {
  Slot& slot = slots_[index];
  for (std::uint8_t offset = 0; offset < slot.page_count; ++offset) {
    if (pages_[slot.first_page + offset].event_active) {
      return;
    }
  }
  settle(slot);
  slot.loop_page = next_looping(slot, slot.loop_page, 1, true);
}

void Controller::settle(Slot& slot) const {
  if (!looping(pages_[slot.loop_page])) {
    slot.loop_page = next_looping(slot, slot.loop_page, 1, true);
  }
}

bool Controller::matches(const Page& page) const {
  const conditions::Watched watched = conditions::watch(page.read(page.read_context));
  for (std::size_t rule = 0; rule < page.condition_count; ++rule) {
    const configuration::ValueCondition& condition = page.conditions[rule];
    if (conditions::condition_matches(condition.op, watched,
                                      static_cast<double>(condition.value))) {
      return true;
    }
  }
  return false;
}

bool Controller::looping(const Page& page) const {
  return page.in_loop && (!page.loop_while || (page.read != nullptr && matches(page)));
}

std::uint8_t Controller::next_looping(const Slot& slot, const std::uint8_t from, const int delta,
                                      const bool wrap) const {
  const int count = slot.page_count;
  const int current = from - slot.first_page;
  for (int distance = 1; distance <= count; ++distance) {
    int offset = current + (delta > 0 ? distance : -distance);
    if (!wrap && (offset < 0 || offset >= count)) {
      return from;
    }
    offset = ((offset % count) + count) % count;
    if (looping(pages_[slot.first_page + offset])) {
      return static_cast<std::uint8_t>(slot.first_page + offset);
    }
  }
  return from;
}

std::optional<double> Controller::compared(const Page& page) const {
  const std::optional<double> value = conditions::watch(page.read(page.read_context)).number;
  if (!value.has_value() || page.change_step <= 0.0F) {
    return value;
  }
  return std::round(*value / page.change_step);
}

bool Controller::raised(Page& page) {
  if (page.read == nullptr || page.trigger == configuration::SlotTrigger::none) {
    return false;
  }
  bool fires = false;
  if (page.trigger == configuration::SlotTrigger::value_changed) {
    const std::optional<double> value = compared(page);
    fires = value.has_value() && page.has_last && *value != page.last_value;
    page.last_value = value.value_or(page.last_value);
    page.has_last = value.has_value();
  } else {
    const bool holds = matches(page);
    fires = holds && (page.duration_from == configuration::SlotDurationFrom::rule_end ||
                      !page.holding);
    page.holding = holds;
  }

  if (page.dismissed && dismissal_holds(page, fires)) {
    page.event_active = false;
    return false;
  }
  if (fires) {
    page.event_active = true;
    page.started = lv_tick_get();
    return true;
  }
  if (!page.event_active) {
    return false;
  }
  if (page.duration_ms == 0 || lv_tick_elaps(page.started) >= page.duration_ms) {
    page.event_active = false;
  }
  return page.event_active;
}

std::uint8_t Controller::selection(const Slot& slot) {
  std::uint8_t event = kNoPage;
  for (std::uint8_t offset = 0; offset < slot.page_count; ++offset) {
    const std::uint8_t index = static_cast<std::uint8_t>(slot.first_page + offset);
    if (raised(pages_[index]) && event == kNoPage) {
      event = index;
    }
  }
  if (slot.held_page != kNoPage) {
    return slot.held_page;
  }
  if (event != kNoPage) {
    return event;
  }
  return looping(pages_[slot.loop_page]) ? slot.loop_page
                                         : next_looping(slot, slot.loop_page, 1, true);
}

void Controller::refresh(const bool shown_only) {
  bool revealed = false;
  for (std::size_t index = 0; index < count_; ++index) {
    Slot& slot = slots_[index];
    const bool viewed = frame::in_view(slot.container);
    if (shown_only && !viewed) {
      slot.watched = false;
      continue;
    }
    if (!slot.watched) {
      rebase(slot);
    }
    slot.watched = viewed;
    const std::uint8_t showing = selection(slot);
    for (std::uint8_t offset = 0; offset < slot.page_count; ++offset) {
      const std::uint8_t page = static_cast<std::uint8_t>(slot.first_page + offset);
      lv_obj_t* const object = pages_[page].object;
      revealed = revealed || (viewed && page == showing && lv_obj_is_hidden(object));
      lv_obj_set_hidden(object, page != showing);
    }
  }
  if (revealed && page_shown_ != nullptr) {
    page_shown_(page_shown_context_);
  }
}

}
