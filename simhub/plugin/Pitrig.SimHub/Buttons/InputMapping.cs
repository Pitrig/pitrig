using System;
using System.Collections.Generic;

namespace Pitrig.SimHub
{
    internal sealed class InputMapping
    {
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
            Profiles = source.Profiles ?? previous.Profiles;
            Own = source.Own ?? previous.Own;
        }

        public Dictionary<string, uint> Buttons { get; }

        public Dictionary<string, int> Positions { get; }

        public Dictionary<int, string> Names { get; private set; }

        public Dictionary<int, List<string>> Actions { get; private set; }

        public string Turns { get; private set; }

        public ProfileChoices Profiles { get; private set; }

        public OwnFieldSet Own { get; private set; }

        public static InputMapping Of(IEnumerable<KeyValuePair<int, string>> buttons,
            IEnumerable<KeyValuePair<int, string>> positions, IEnumerable<KeyValuePair<int, string>> names,
            IEnumerable<KeyValuePair<int, string>> does, string turns, ProfileChoices profiles, OwnFieldSet own)
        {
            var mapping = new InputMapping { Profiles = profiles, Own = own };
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
            var root = JsonParts.Root(modules);
            var mapping = ReadInputs(JsonParts.Child(root, "inputs"));
            mapping.Profiles = ProfileChoices.Read(root);
            mapping.Own = OwnFieldSet.Read(root);
            if (dashboard == null) return mapping;
            var texts = ButtonActions.Parse(dashboard);
            mapping.Actions = texts.Actions;
            mapping.Turns = texts.Turns;
            return mapping;
        }

        public InputMapping Inherit(InputMapping previous)
        {
            var complete = Names != null && Actions != null && Turns != null && Profiles != null && Own != null;
            if (previous == null || complete) return this;
            return new InputMapping(this, previous);
        }

        private static InputMapping ReadInputs(Dictionary<string, object> inputs)
        {
            if (inputs == null) return new InputMapping();
            var mapping = new InputMapping { Names = new Dictionary<int, string>() };
            var buttons = JsonParts.Items(inputs, "buttons");
            for (var button = 0; button < buttons.Length; button += 1)
            {
                var entry = buttons[button] as Dictionary<string, object>;
                mapping.Name(button + 1, entry);
                foreach (var id in Ids(entry, "sources")) mapping.Press(button + 1, id);
            }
            var positions = Ids(JsonParts.Child(inputs, "switch"), "positions");
            for (var position = 0; position < positions.Count; position += 1) mapping.Place(position + 1, positions[position]);
            return mapping;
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
            var name = JsonParts.Text(entry, "name");
            if (name.Length > 0) Names[button] = name;
        }

        private void Place(int position, string id)
        {
            if (position < 1 || position > InputState.PositionCount || string.IsNullOrEmpty(id)) return;
            if (!Positions.ContainsKey(id)) Positions[id] = position;
        }

        private static List<string> Ids(Dictionary<string, object> parent, string key)
        {
            var ids = new List<string>();
            foreach (var item in JsonParts.Items(parent, key))
            {
                var id = JsonParts.Text(item as Dictionary<string, object>, "id");
                if (id.Length > 0) ids.Add(id);
            }
            return ids;
        }
    }
}
