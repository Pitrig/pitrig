using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;

namespace Pitrig.SimHub
{
    internal sealed class ButtonRow
    {
        public int Number { get; set; }

        public string Text { get; set; }

        public string Label { get; set; }

        public Deed? Deed { get; set; }

        public uint Bit => 1u << (Number - 1);
    }

    internal sealed class PortRows
    {
        public string Port { get; set; }

        public List<ButtonRow> Rows { get; } = new List<ButtonRow>();

        public uint Held { get; set; }

        public uint Recent { get; set; }
    }

    internal static class ButtonRows
    {
        private const long RecentPressMs = 300;
        private const string PluginSuffix = "Plugin.";

        public static bool Recent(InputSnapshot snapshot)
        {
            return snapshot.LastAgeMs <= RecentPressMs;
        }

        public static List<PortRows> Build(InputSnapshot snapshot)
        {
            var result = new List<PortRows>();
            foreach (var port in snapshot.Ports)
            {
                var rows = new PortRows
                {
                    Port = port.Port,
                    Held = port.Held,
                    Recent = Recent(snapshot) ? port.LastButtons : 0
                };
                for (var number = 1; number <= InputState.ButtonCount; number += 1) Add(rows, port.Mapping, number);
                if (rows.Rows.Count > 0) result.Add(rows);
            }
            return result;
        }

        public static string Signature(List<PortRows> ports, Func<string, string> caption)
        {
            return string.Join("\n", ports.Select(port => caption(port.Port) + "\u0001" + string.Join("\u0002",
                port.Rows.Select(row => row.Number.ToString(CultureInfo.InvariantCulture) + "\u0003" + row.Text + "\u0003" +
                                        row.Label + "\u0003" + row.Deed))));
        }

        public static string Clean(string input)
        {
            var dot = input.IndexOf('.');
            var name = dot > 0 && input.Substring(0, dot + 1).EndsWith(PluginSuffix, StringComparison.OrdinalIgnoreCase)
                ? input.Substring(dot + 1)
                : input;
            return name.Replace('_', ' ');
        }

        public static string Name(InputMapping mapping, int number)
        {
            return mapping.Names != null && mapping.Names.TryGetValue(number, out var name) && name.Length > 0 ? name : null;
        }

        private static void Add(PortRows rows, InputMapping mapping, int number)
        {
            var inputs = InputsOf(mapping, number);
            var label = Name(mapping, number) ??
                        (inputs.Count > 0 ? string.Join(", ", inputs.Select(Clean)) : UiText.ButtonsButton(number));
            List<string> actions = null;
            var told = mapping.Actions != null;
            if (told) mapping.Actions.TryGetValue(number, out actions);
            if (actions != null && actions.Count > 0)
            {
                foreach (var text in actions) rows.Rows.Add(new ButtonRow { Number = number, Text = text, Label = label, Deed = Deeds.Of(text) });
            }
            else if (inputs.Count > 0)
            {
                var text = told ? UiText.ButtonsNoAction : UiText.ButtonsButton(number);
                rows.Rows.Add(new ButtonRow { Number = number, Text = text, Label = label, Deed = told ? Deed.None : (Deed?)null });
            }
        }

        private static List<string> InputsOf(InputMapping mapping, int number)
        {
            var bit = 1u << (number - 1);
            return mapping.Buttons.Where(pair => (pair.Value & bit) != 0).Select(pair => pair.Key)
                .OrderBy(id => id, StringComparer.OrdinalIgnoreCase).ToList();
        }
    }
}
