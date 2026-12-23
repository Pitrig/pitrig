using System.Collections.Generic;
using System.Linq;

namespace Pitrig.SimHub
{
    internal sealed class LastPress
    {
        public int Number { get; private set; }

        public string Label { get; private set; }

        public bool Turned { get; private set; }

        public string Did { get; private set; }

        public Deed Deed { get; private set; }

        public bool Lit { get; private set; }

        public static LastPress Of(InputSnapshot snapshot)
        {
            if (snapshot.LastInput.Length == 0) return null;
            var heard = snapshot.Ports.Where(port => port.LastButtons != 0 || port.LastPosition > 0).ToList();
            var bits = heard.Aggregate(0u, (all, port) => all | port.LastButtons);
            var number = NumberOf(bits);
            var press = new LastPress
            {
                Number = number,
                Label = LabelOf(snapshot, heard, number),
                Lit = ButtonRows.Recent(snapshot) || heard.Any(port => (port.Held & port.LastButtons) != 0)
            };
            var actions = heard.SelectMany(ActionsOf).Distinct().ToList();
            var selected = heard.Select(port => port.LastPosition).FirstOrDefault(position => position > 0);
            if (actions.Count > 0)
            {
                press.Did = string.Join(", ", actions);
                press.Deed = Deeds.Of(actions[0]);
            }
            else if (selected > 0)
            {
                press.Turn(selected, heard.Select(port => port.Mapping.Turns).FirstOrDefault(text => !string.IsNullOrEmpty(text)));
            }
            else if (heard.Count == 0 || heard.Any(port => port.Mapping.Actions != null))
            {
                press.Did = UiText.ButtonsNoAction;
            }
            return press;
        }

        private void Turn(int position, string block)
        {
            Turned = true;
            Number = position;
            Label = UiText.ButtonsPosition(position);
            if (block == null) return;
            Did = UiText.ButtonsTurns(block);
            Deed = Deed.NextPage;
        }

        private static IEnumerable<string> ActionsOf(PortSnapshot port)
        {
            if (port.Mapping.Actions == null) yield break;
            for (var number = 1; number <= InputState.ButtonCount; number += 1)
            {
                if ((port.LastButtons & (1u << (number - 1))) == 0) continue;
                if (!port.Mapping.Actions.TryGetValue(number, out var list)) continue;
                foreach (var text in list) yield return text;
            }
        }

        private static int NumberOf(uint bits)
        {
            for (var number = 1; number <= InputState.ButtonCount; number += 1)
            {
                if ((bits & (1u << (number - 1))) != 0) return number;
            }
            return 0;
        }

        private static string LabelOf(InputSnapshot snapshot, List<PortSnapshot> heard, int number)
        {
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
