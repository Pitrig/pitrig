using System.Collections.Generic;

namespace Pitrig.SimHub
{
    public class KnobSettings
    {
        public bool Enabled { get; set; }

        public bool FromKnobs { get; set; } = true;

        public List<Knob> Knobs { get; set; } = new List<Knob>();

        public Dictionary<string, GameKnobs> Games { get; set; } = new Dictionary<string, GameKnobs>();
    }

    public class Knob
    {
        public string Id { get; set; }

        public string Setting { get; set; }

        public int Position { get; set; }

        public List<string> Inputs { get; set; } = new List<string>();
    }

    public class GameKnobs
    {
        public Dictionary<string, string> Settings { get; set; } = new Dictionary<string, string>();

        public Dictionary<string, KnobScale> Scales { get; set; } = new Dictionary<string, KnobScale>();

        public Dictionary<string, KnobKeys> Keys { get; set; } = new Dictionary<string, KnobKeys>();

        public List<string> Reversed { get; set; } = new List<string>();

        public bool Worked { get; set; }

        public double HoldMs { get; set; }

        public double ShortestHoldMs { get; set; }

        public int CleanSeries { get; set; }
    }

    public class KnobScale
    {
        public double First { get; set; } = CarSetting.WholeStep;

        public Dictionary<string, double> Cars { get; set; } = new Dictionary<string, double>();
    }

    public class KnobKeys
    {
        public int Up { get; set; }

        public int Down { get; set; }

        public static bool Complete(KnobKeys keys)
        {
            return keys != null && keys.Up != 0 && keys.Down != 0;
        }

        public static bool Same(KnobKeys one, KnobKeys other)
        {
            return one?.Up == other?.Up && one?.Down == other?.Down;
        }

        public static bool SamePair(KnobKeys one, KnobKeys other)
        {
            return Same(one, other) || Same(one, other?.Reversed());
        }

        public KnobKeys Reversed()
        {
            return new KnobKeys { Up = Down, Down = Up };
        }
    }
}
