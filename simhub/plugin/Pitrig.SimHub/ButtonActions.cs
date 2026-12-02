using System;
using System.Collections.Generic;
using System.Globalization;
using System.Web.Script.Serialization;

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

        public static ButtonTexts Parse(string dashboard)
        {
            var texts = new ButtonTexts();
            if (string.IsNullOrEmpty(dashboard) || dashboard.IndexOf(Section, StringComparison.Ordinal) < 0) return texts;
            try
            {
                var root = new JavaScriptSerializer { MaxJsonLength = int.MaxValue }
                    .DeserializeObject(dashboard) as Dictionary<string, object>;
                var controls = Child(Child(root, "dashboard") ?? root, "controls");
                if (controls == null) return texts;
                if (controls.TryGetValue("bindings", out var list) && list is object[] bindings)
                {
                    foreach (var binding in bindings) Add(texts, binding as Dictionary<string, object>);
                }
                texts.Turns = Text(Child(controls, "switch"), "slot");
            }
            catch (Exception exception) when (exception is ArgumentException || exception is InvalidOperationException)
            {
                return new ButtonTexts();
            }
            return texts;
        }

        private static void Add(ButtonTexts texts, Dictionary<string, object> binding)
        {
            var button = Number(binding, "button", 1);
            if (binding == null || button < 1 || button > InputState.ButtonCount) return;
            var action = binding.ContainsKey("action") ? Text(binding, "action") : DefaultAction;
            var text = Describe(action, Text(binding, "slot"), Text(binding, "screen"), Number(binding, "page", 1));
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
                default: return null;
            }
        }

        private static Dictionary<string, object> Child(Dictionary<string, object> parent, string key)
        {
            return parent != null && parent.TryGetValue(key, out var value) ? value as Dictionary<string, object> : null;
        }

        private static string Text(Dictionary<string, object> parent, string key)
        {
            return parent != null && parent.TryGetValue(key, out var value) && value is string text ? text : string.Empty;
        }

        private static int Number(Dictionary<string, object> parent, string key, int fallback)
        {
            if (parent == null || !parent.TryGetValue(key, out var value)) return fallback;
            switch (value)
            {
                case int whole: return whole;
                case long wide: return wide > int.MaxValue || wide < int.MinValue ? fallback : (int)wide;
                case decimal exact: return exact > int.MaxValue || exact < int.MinValue ? fallback : (int)exact;
                case double real: return double.IsNaN(real) || Math.Abs(real) > int.MaxValue ? fallback : (int)real;
                default: return int.TryParse(Convert.ToString(value, CultureInfo.InvariantCulture), NumberStyles.Integer,
                    CultureInfo.InvariantCulture, out var parsed) ? parsed : fallback;
            }
        }
    }
}
