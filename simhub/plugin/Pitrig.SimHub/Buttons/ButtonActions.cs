using System;
using System.Collections.Generic;

namespace Pitrig.SimHub
{
    internal sealed class ButtonTexts
    {
        public Dictionary<int, List<string>> Actions { get; } = new Dictionary<int, List<string>>();

        public string Turns { get; set; } = string.Empty;
    }

    internal static class ButtonActions
    {
        private const string Section = "\"controls\"";
        private const string DefaultAction = "next_screen";

        private static readonly string[] Lists = { "bindings", "more_bindings" };

        public static ButtonTexts Parse(string dashboard)
        {
            var texts = new ButtonTexts();
            if (string.IsNullOrEmpty(dashboard) || dashboard.IndexOf(Section, StringComparison.Ordinal) < 0) return texts;
            var root = JsonParts.Root(dashboard);
            var controls = JsonParts.Child(JsonParts.Child(root, "dashboard") ?? root, "controls");
            foreach (var list in Lists)
            {
                foreach (var binding in JsonParts.Items(controls, list)) Add(texts, binding as Dictionary<string, object>);
            }
            texts.Turns = JsonParts.Text(JsonParts.Child(controls, "switch"), "slot");
            return texts;
        }

        private static void Add(ButtonTexts texts, Dictionary<string, object> binding)
        {
            var button = JsonParts.Number(binding, "button", 1);
            if (binding == null || button < 1 || button > InputState.ButtonCount) return;
            var action = binding.ContainsKey("action") ? JsonParts.Text(binding, "action") : DefaultAction;
            var text = Describe(action, JsonParts.Text(binding, "slot"), JsonParts.Text(binding, "screen"),
                JsonParts.Number(binding, "page", 1));
            if (text == null) return;
            if (!texts.Actions.TryGetValue(button, out var list)) texts.Actions[button] = list = new List<string>();
            list.Add(text);
        }

        private static string Describe(string action, string block, string screen, int page)
        {
            switch (action)
            {
                case "next_screen": return UiText.ActionsNextScreen;
                case "previous_screen": return UiText.ActionsPreviousScreen;
                case "show_screen": return UiText.ActionsShowScreen(screen);
                case "hold_screen": return UiText.ActionsHoldScreen(screen);
                case "home_screen": return UiText.ActionsHomeScreen;
                case "next_page": return UiText.ActionsNextPage(block);
                case "previous_page": return UiText.ActionsPreviousPage(block);
                case "show_page": return UiText.ActionsShowPage(block, page);
                case "hold_page": return UiText.ActionsHoldPage(block, page);
                case "dismiss_page": return UiText.ActionsDismissPage(block);
                case "display_brighter": return UiText.ActionsDisplayBrighter;
                case "display_dimmer": return UiText.ActionsDisplayDimmer;
                case "leds_brighter": return UiText.ActionsLedsBrighter;
                case "leds_dimmer": return UiText.ActionsLedsDimmer;
                case "leds_toggle": return UiText.ActionsLedsToggle;
                case "next_led_profile": return UiText.ActionsNextLedProfile;
                default: return null;
            }
        }
    }
}
