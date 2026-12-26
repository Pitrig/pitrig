using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.Text;

namespace Pitrig.SimHub
{
    internal sealed class InputState
    {
        public const int ButtonCount = ConfigurationContract.MaximumInputButtons;
        public const int PositionCount = ConfigurationContract.MaximumSwitchPositions;
        public const string ButtonAction = "Button";
        public const string PositionAction = "SwitchPosition";

        private const long MinimumPressMs = 60;
        private const long StalePressMs = 250;
        private const int ReportBudget = 1000;
        private const string TraceSource = "inputs";

        private static readonly string ActionPrefix = nameof(PitrigPlugin) + ".";

        private readonly object gate = new object();
        private readonly Stopwatch clock = Stopwatch.StartNew();
        private readonly HashSet<string> pressed = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        private readonly Dictionary<string, PortInputs> ports =
            new Dictionary<string, PortInputs>(StringComparer.OrdinalIgnoreCase);
        private volatile Action<string> listener;
        private uint actions;
        private int position;
        private DrivenCar driven = DrivenCar.None;
        private string lastInput = string.Empty;
        private bool lastIsAction;
        private long lastAt;

        public int Position(string port)
        {
            lock (gate) return Entry(port).Position;
        }

        public DrivenCar Driven
        {
            get
            {
                lock (gate) return driven;
            }
        }

        public void Drive(string game, string car, string name, bool playing)
        {
            lock (gate) driven = driven.Next(game, car, name, playing);
        }

        public int Profile(string port)
        {
            lock (gate) return driven.Playing ? Entry(port).Mapping.Profiles?.Of(driven.Game, driven.Id) ?? 0 : 0;
        }

        public OwnFieldSet Own(string port)
        {
            lock (gate) return Entry(port).Mapping.Own;
        }

        public void Listen(Action<string> report)
        {
            listener = report;
        }

        public uint TakeButtons(string port = null)
        {
            lock (gate)
            {
                var entry = Entry(port);
                var age = clock.ElapsedMilliseconds - entry.LatchedAt;
                var buttons = actions | Physical(entry) | (age <= StalePressMs ? entry.Latched : 0);
                if (age >= MinimumPressMs) entry.Latched = 0;
                return buttons;
            }
        }

        public void Action(int button, bool down)
        {
            if (button < 0 || button >= ButtonCount) return;
            var bit = 1u << button;
            lock (gate)
            {
                if (!down)
                {
                    actions &= ~bit;
                }
                else
                {
                    var now = clock.ElapsedMilliseconds;
                    foreach (var entry in ports.Values)
                    {
                        entry.Latch(bit, now);
                        entry.LastButtons = bit;
                        entry.LastPosition = 0;
                    }
                    if (pressed.Count > 0) actions |= bit;
                    Remember(ActionPrefix + ButtonAction + (button + 1).ToString(CultureInfo.InvariantCulture), true);
                }
                Report("action=" + (button + 1).ToString(CultureInfo.InvariantCulture), down);
            }
        }

        public void Select(int selected)
        {
            if (selected < 1 || selected > PositionCount) return;
            lock (gate)
            {
                position = selected;
                foreach (var entry in ports.Values)
                {
                    entry.Position = selected;
                    entry.LastButtons = 0;
                    entry.LastPosition = selected;
                }
                Remember(ActionPrefix + PositionAction + selected.ToString(CultureInfo.InvariantCulture), true);
                Report(null, true);
            }
        }

        public void Changed(string input, bool down)
        {
            if (string.IsNullOrEmpty(input)) return;
            lock (gate)
            {
                if (down)
                {
                    pressed.Add(input);
                    Press(input);
                }
                else
                {
                    pressed.Remove(input);
                    if (pressed.Count == 0) actions = 0;
                }
                Report("input=" + input, down);
            }
            PluginTrace.Event(TraceSource, input + (down ? " down" : " up"));
        }

        public void ReleaseAll()
        {
            lock (gate)
            {
                pressed.Clear();
                actions = 0;
                Report(null, false);
            }
        }

        public void Map(string board, InputMapping mapping)
        {
            lock (gate)
            {
                var entry = Entry(board);
                entry.Mapping = mapping.Inherit(entry.Mapping);
            }
        }

        public void Forget(string board)
        {
            lock (gate) ports.Remove(board);
        }

        public InputSnapshot Snapshot()
        {
            lock (gate)
            {
                var list = new List<PortSnapshot>();
                foreach (var pair in ports)
                {
                    if (pair.Key.Length == 0) continue;
                    list.Add(new PortSnapshot
                    {
                        Port = pair.Key,
                        Mapping = pair.Value.Mapping,
                        Held = actions | Physical(pair.Value),
                        Position = pair.Value.Position,
                        LastButtons = pair.Value.LastButtons,
                        LastPosition = pair.Value.LastPosition
                    });
                }
                list.Sort((first, second) => string.Compare(first.Port, second.Port, StringComparison.OrdinalIgnoreCase));
                return new InputSnapshot
                {
                    Ports = list,
                    Actions = actions,
                    Position = position,
                    LastInput = lastInput,
                    LastIsAction = lastIsAction,
                    LastAgeMs = clock.ElapsedMilliseconds - lastAt
                };
            }
        }

        private PortInputs Entry(string port)
        {
            var key = port ?? string.Empty;
            if (!ports.TryGetValue(key, out var entry)) ports[key] = entry = new PortInputs(position);
            return entry;
        }

        private void Press(string input)
        {
            var now = clock.ElapsedMilliseconds;
            foreach (var entry in ports.Values)
            {
                var buttons = ButtonsOf(entry, input);
                var selected = PositionOf(entry, input);
                entry.Latch(buttons, now);
                if (selected > 0) entry.Position = selected;
                entry.LastButtons = buttons;
                entry.LastPosition = selected;
            }
            var shared = PositionOf(null, input);
            if (shared > 0) position = shared;
            Remember(input, false);
        }

        private void Remember(string input, bool action)
        {
            lastInput = input;
            lastIsAction = action;
            lastAt = clock.ElapsedMilliseconds;
        }

        private void Report(string change, bool down)
        {
            var report = listener;
            if (report == null) return;
            var text = new StringBuilder();
            if (change != null) text.Append(change).Append("\ndown=").Append(down ? '1' : '0').Append('\n');
            text.Append("actions=").Append(actions.ToString(CultureInfo.InvariantCulture))
                .Append("\nbuttons=").Append((actions | Physical(null)).ToString(CultureInfo.InvariantCulture))
                .Append("\nswitch=").Append(position.ToString(CultureInfo.InvariantCulture)).Append('\n');
            foreach (var name in pressed)
            {
                if (text.Length + name.Length > ReportBudget) break;
                text.Append("pressed=").Append(name).Append('\n');
            }
            report(text.ToString());
        }

        private uint Physical(PortInputs entry)
        {
            uint mask = 0;
            foreach (var input in pressed) mask |= ButtonsOf(entry, input);
            return mask;
        }

        private uint ButtonsOf(PortInputs entry, string input)
        {
            uint mask = 0;
            if (entry != null && entry.Wired)
            {
                return entry.Mapping.Buttons.TryGetValue(input, out var own) ? own : 0;
            }
            foreach (var other in ports.Values)
            {
                if (other.Mapping.Buttons.TryGetValue(input, out var bits)) mask |= bits;
            }
            return mask;
        }

        private int PositionOf(PortInputs entry, string input)
        {
            if (entry != null && entry.Wired)
            {
                return entry.Mapping.Positions.TryGetValue(input, out var own) ? own : 0;
            }
            foreach (var other in ports.Values)
            {
                if (other.Mapping.Positions.TryGetValue(input, out var selected)) return selected;
            }
            return 0;
        }
    }
}
