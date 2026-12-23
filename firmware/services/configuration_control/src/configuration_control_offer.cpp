#include <algorithm>
#include <string_view>

#include "configuration_control.hpp"
#include "control_protocol_generated.hpp"

namespace pitrig::configuration {
namespace {

constexpr std::size_t kMaximumVersionLength = 9;

[[nodiscard]] bool is_version(const std::string_view text) {
  return !text.empty() && text.size() <= kMaximumVersionLength &&
         std::all_of(text.begin(), text.end(), [](const char character) {
           return character == '.' || (character >= '0' && character <= '9');
         });
}

}

void ConfigurationControl::handle_offer(const std::span<const std::uint8_t> argument) {
  if (offer_handler_ == nullptr) {
    (void)send_text(PITRIG_CONTROL_PREFIX "ERR:unsupported\n");
    return;
  }
  const std::string_view text(reinterpret_cast<const char*>(argument.data()), argument.size());
  if (!text.starts_with(':') || !is_version(text.substr(1))) {
    (void)send_text(PITRIG_CONTROL_PREFIX "ERR:unknown_version\n");
    return;
  }
  (void)send_text(offer_handler_(text.substr(1), offer_context_)
                      ? PITRIG_CONTROL_PREFIX "OK:OFFER\n"
                      : PITRIG_CONTROL_PREFIX "ERR:unsupported\n");
}

}
