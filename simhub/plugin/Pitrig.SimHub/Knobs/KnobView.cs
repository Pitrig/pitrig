using System;
using System.Collections.Generic;
using System.Linq;

namespace Pitrig.SimHub
{
    internal sealed class KnobView
    {
        public string Id { get; set; }

        public IReadOnlyList<string> Inputs { get; set; }

        public int Positions => Inputs.Count;

        public int Position { get; set; }

        public bool Heard { get; set; }

        public CarSetting Setting { get; set; }

        public double? First { get; set; }

        public double? Level { get; set; }

        public double? Top { get; set; }

        public KnobPhase Phase { get; set; }

        public KnobKeys Keys { get; set; }

        public KnobKeys GameKeys { get; set; }

        public bool HasKeys => KnobKeys.Complete(Keys);

        public bool KeysInGame => HasKeys && KnobKeys.SamePair(Keys, GameKeys);

        public bool KeysUnknown => HasKeys && GameKeys != null && !KeysInGame;

        public double? ValueAt(int position)
        {
            if (Setting == null || First == null || position < 1) return null;
            var value = First.Value + (position - 1) * Setting.Step;
            return Top >= Level ? Math.Min(value, Top.Value) : value;
        }

        public int LevelPosition()
        {
            if (Phase == KnobPhase.Reached || Shows(Position)) return Position;
            for (var position = 1; position <= Positions; position += 1)
            {
                if (Shows(position)) return position;
            }
            return 0;
        }

        private bool Shows(int position)
        {
            return Level is double level && ValueAt(position) is double value && Math.Abs(level - value) <= Setting.Step / 2;
        }
    }

    internal sealed class KnobPanelView
    {
        public bool Enabled { get; set; }

        public bool FromKnobs { get; set; }

        public string RunningGame { get; set; }

        public bool GameOpen { get; set; }

        public bool Supported => RunningGame == null || KnobGames.Of(RunningGame) != null;

        public List<KnobView> Knobs { get; } = new List<KnobView>();

        public bool Worked { get; set; }

        public bool InCar => Knobs.Any(knob => knob.Level != null);

        public string Learning { get; set; }

        public int Found { get; set; }

        public bool Enough => Found >= KnobLearning.MinimumPositions;

        public bool Relative { get; set; }

        public bool Taken { get; set; }
    }
}
