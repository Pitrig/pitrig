namespace Pitrig.SimHub
{
    internal sealed class PortInputs
    {
        public PortInputs(int position)
        {
            Position = position;
        }

        public InputMapping Mapping { get; set; } = InputMapping.Empty;

        public uint Latched { get; set; }

        public long LatchedAt { get; set; }

        public int Position { get; set; }

        public uint LastButtons { get; set; }

        public int LastPosition { get; set; }

        public bool Wired => Mapping.Buttons.Count > 0 || Mapping.Positions.Count > 0;

        public void Latch(uint bits, long now)
        {
            if (bits == 0) return;
            Latched |= bits;
            LatchedAt = now;
        }
    }

    internal sealed class PortSnapshot
    {
        public string Port { get; set; }

        public InputMapping Mapping { get; set; }

        public uint Held { get; set; }

        public int Position { get; set; }

        public uint LastButtons { get; set; }

        public int LastPosition { get; set; }
    }

    internal sealed class InputSnapshot
    {
        public System.Collections.Generic.List<PortSnapshot> Ports { get; set; }

        public uint Actions { get; set; }

        public int Position { get; set; }

        public string LastInput { get; set; }

        public bool LastIsAction { get; set; }

        public long LastAgeMs { get; set; }
    }
}
