using System;

namespace Pitrig.SimHub
{
    internal enum KnobPhase
    {
        Idle,
        Waiting,
        Away,
        Missing,
        Turning,
        Reached,
        Limit,
        Stuck,
        WrongWay
    }

    internal sealed class KnobReading
    {
        public const double SameLevel = 0.001;

        public bool Live { get; set; }

        public double? Level { get; set; }

        public double? Top { get; set; }

        public double? Unit { get; set; }

        public bool Wraps { get; set; }

        public static bool Same(double? one, double? other)
        {
            return one == null || other == null ? one == other : Math.Abs(one.Value - other.Value) < SameLevel;
        }
    }
}
