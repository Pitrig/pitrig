using System.Collections.Generic;
using System.Linq;

namespace Pitrig.SimHub
{
    internal sealed class TestLine
    {
        public string Text { get; set; }

        public Tone? Tone { get; set; }
    }

    internal static class ButtonTest
    {
        public static TestLine Of(InputSnapshot snapshot)
        {
            if (snapshot.LastInput.Length == 0) return new TestLine { Text = UiText.ButtonsPressAny };
            var heard = snapshot.Ports.Where(port => port.LastButtons != 0 || port.LastPosition > 0).ToList();
            var bits = heard.Aggregate(0u, (all, port) => all | port.LastButtons);
            var selected = heard.Select(port => port.LastPosition).FirstOrDefault(position => position > 0);
            var label = LabelOf(snapshot, heard, bits);
            var actions = new List<string>();
            foreach (var port in heard) Collect(actions, port);
            if (actions.Count > 0)
            {
                return new TestLine { Text = label + " → " + string.Join(", ", actions), Tone = Tone.Good };
            }
            if (selected > 0)
            {
                var turns = heard.Select(port => port.Mapping.Turns).FirstOrDefault(text => !string.IsNullOrEmpty(text));
                var text = UiText.ButtonsSwitchPosition(selected);
                return new TestLine { Text = turns == null ? text : text + " → " + turns, Tone = Tone.Good };
            }
            return new TestLine { Text = UiText.ButtonsDoesNothing(label), Tone = Tone.Waiting };
        }

        private static void Collect(List<string> actions, PortSnapshot port)
        {
            if (port.Mapping.Actions == null) return;
            for (var number = 1; number <= InputState.ButtonCount; number += 1)
            {
                if ((port.LastButtons & (1u << (number - 1))) == 0) continue;
                if (!port.Mapping.Actions.TryGetValue(number, out var list)) continue;
                foreach (var text in list)
                {
                    if (!actions.Contains(text)) actions.Add(text);
                }
            }
        }

        private static string LabelOf(InputSnapshot snapshot, List<PortSnapshot> heard, uint bits)
        {
            var number = 0;
            while (number < InputState.ButtonCount && (bits & (1u << number)) == 0) number += 1;
            number = number == InputState.ButtonCount ? 0 : number + 1;
            if (snapshot.LastIsAction)
            {
                return number > 0 ? UiText.ButtonsButton(number) : ButtonRows.Clean(snapshot.LastInput);
            }
            var names = heard.Where(port => number > 0 && (port.LastButtons & (1u << (number - 1))) != 0)
                .Select(port => ButtonRows.Name(port.Mapping, number));
            return names.FirstOrDefault(name => name != null) ?? ButtonRows.Clean(snapshot.LastInput);
        }
    }
}
