using System;
using System.Collections.Generic;
using System.Web.Script.Serialization;

namespace Pitrig.SimHub
{
    internal sealed class InputMapping
    {
        private const string Section = "\"inputs\"";

        public static readonly InputMapping Empty = new InputMapping();

        private InputMapping()
        {
            Buttons = new Dictionary<string, uint>(StringComparer.OrdinalIgnoreCase);
            Positions = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
        }

        private InputMapping(InputMapping source, InputMapping previous)
        {
            Buttons = source.Buttons;
            Positions = source.Positions;
            Names = source.Names ?? previous.Names;
            Actions = source.Actions ?? previous.Actions;
            Turns = source.Turns ?? previous.Turns;
        }

        public Dictionary<string, uint> Buttons { get; }

        public Dictionary<string, int> Positions { get; }

        public Dictionary<int, string> Names { get; private set; }

        public Dictionary<int, List<string>> Actions { get; private set; }

        public string Turns { get; private set; }

        public static InputMapping Of(IEnumerable<KeyValuePair<int, string>> buttons,
            IEnumerable<KeyValuePair<int, string>> positions, IEnumerable<KeyValuePair<int, string>> names,
            IEnumerable<KeyValuePair<int, string>> does, string turns)
        {
            var mapping = new InputMapping();
            foreach (var pair in buttons) mapping.Press(pair.Key, pair.Value);
            foreach (var pair in positions) mapping.Place(pair.Key, pair.Value);
            if (names == null) return mapping;
            mapping.Names = new Dictionary<int, string>();
            foreach (var pair in names)
            {
                if (pair.Key >= 1 && pair.Key <= InputState.ButtonCount && pair.Value.Length > 0) mapping.Names[pair.Key] = pair.Value;
            }
            mapping.Actions = new Dictionary<int, List<string>>();
            foreach (var pair in does ?? new KeyValuePair<int, string>[0])
            {
                if (pair.Key < 1 || pair.Key > InputState.ButtonCount || pair.Value.Length == 0) continue;
                if (!mapping.Actions.TryGetValue(pair.Key, out var list)) mapping.Actions[pair.Key] = list = new List<string>();
                list.Add(pair.Value);
            }
            mapping.Turns = turns ?? string.Empty;
            return mapping;
        }

        public static InputMapping Parse(string modules, string dashboard = null)
        {
            var mapping = ReadInputs(modules);
            if (dashboard == null) return mapping ?? Empty;
            mapping = mapping ?? new InputMapping();
            var texts = ButtonActions.Parse(dashboard);
            mapping.Actions = texts.Actions;
            mapping.Turns = texts.Turns;
            return mapping;
        }

        public InputMapping Inherit(InputMapping previous)
        {
            if (previous == null || (Names != null && Actions != null && Turns != null)) return this;
            return new InputMapping(this, previous);
        }

        private static InputMapping ReadInputs(string modules)
        {
            if (string.IsNullOrEmpty(modules) || modules.IndexOf(Section, StringComparison.Ordinal) < 0) return null;
            try
            {
                var root = new JavaScriptSerializer().DeserializeObject(modules) as Dictionary<string, object>;
                if (root == null || !root.TryGetValue("inputs", out var section)) return null;
                var inputs = section as Dictionary<string, object>;
                if (inputs == null) return null;
                var mapping = new InputMapping { Names = new Dictionary<int, string>() };
                var buttons = Items(inputs, "buttons");
                for (var button = 0; button < buttons.Length; button += 1)
                {
                    var entry = buttons[button] as Dictionary<string, object>;
                    mapping.Name(button + 1, entry);
                    foreach (var id in Ids(entry, "sources")) mapping.Press(button + 1, id);
                }
                var positions = Ids(inputs.TryGetValue("switch", out var control) ? control as Dictionary<string, object> : null,
                    "positions");
                for (var position = 0; position < positions.Count; position += 1) mapping.Place(position + 1, positions[position]);
                return mapping;
            }
            catch (Exception exception) when (exception is ArgumentException || exception is InvalidOperationException)
            {
                return null;
            }
        }

        private void Press(int button, string id)
        {
            if (button < 1 || button > InputState.ButtonCount || string.IsNullOrEmpty(id)) return;
            Buttons.TryGetValue(id, out var bits);
            Buttons[id] = bits | (1u << (button - 1));
        }

        private void Name(int button, Dictionary<string, object> entry)
        {
            if (button > InputState.ButtonCount || entry == null) return;
            if (entry.TryGetValue("name", out var name) && name is string text && text.Length > 0) Names[button] = text;
        }

        private void Place(int position, string id)
        {
            if (position < 1 || position > InputState.PositionCount || string.IsNullOrEmpty(id)) return;
            if (!Positions.ContainsKey(id)) Positions[id] = position;
        }

        private static object[] Items(Dictionary<string, object> parent, string key)
        {
            return parent != null && parent.TryGetValue(key, out var value) && value is object[] items ? items : new object[0];
        }

        private static List<string> Ids(Dictionary<string, object> parent, string key)
        {
            var ids = new List<string>();
            foreach (var item in Items(parent, key))
            {
                if (item is Dictionary<string, object> entry && entry.TryGetValue("id", out var id) && id is string text &&
                    text.Length > 0)
                {
                    ids.Add(text);
                }
            }
            return ids;
        }
    }
}
