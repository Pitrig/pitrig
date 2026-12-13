using System;

namespace Pitrig.SimHub
{
    internal sealed class JumpFilter
    {
        private const double LargestStep = 0.25;
        private const double HoldSeconds = 1;

        private double awaySince = double.NaN;

        public double? Value { get; private set; }

        public void Reset()
        {
            Value = null;
            awaySince = double.NaN;
        }

        public double? Update(double? input, double now)
        {
            var usable = input.HasValue && !double.IsNaN(input.Value) && !double.IsInfinity(input.Value) ? input : null;
            if (Value == null || usable.HasValue && Math.Abs(usable.Value - Value.Value) <= LargestStep)
            {
                Follow(usable);
                return Value;
            }
            if (double.IsNaN(awaySince)) awaySince = now;
            if (now - awaySince >= HoldSeconds) Follow(usable);
            return Value;
        }

        private void Follow(double? input)
        {
            Value = input;
            awaySince = double.NaN;
        }
    }
}
