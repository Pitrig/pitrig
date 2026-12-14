using System;

namespace Pitrig.SimHub
{
    internal sealed class SessionClock
    {
        private const double MillisecondsPerSecond = 1000;
        private const double JumpSeconds = 5;

        private double? frameAt;
        private double realSeconds;
        private double? observedAt;
        private double observedReal;

        public double Seconds { get; private set; }

        public double Left { get; private set; }

        public double? OutAt { get; private set; }

        public bool Jumped { get; private set; }

        public double Extended => Left > 0 ? Left : -(Seconds - (OutAt ?? Seconds));

        public void Reset()
        {
            OutAt = null;
            observedAt = null;
        }

        public void Tick(double now, bool running)
        {
            if (frameAt != null)
            {
                var passed = Math.Max(0, now - frameAt.Value) / MillisecondsPerSecond;
                realSeconds += passed;
                if (running) Seconds += passed;
            }
            frameAt = now;
        }

        public void Observe(TimeSpan left)
        {
            var change = left.TotalSeconds - Left;
            Left = left.TotalSeconds;
            Jumped = observedAt != null && (change + Seconds - observedAt.Value > JumpSeconds ||
                                            change + realSeconds - observedReal < -JumpSeconds);
            observedAt = Seconds;
            observedReal = realSeconds;
            if (Left > 0) OutAt = null;
            else if (Jumped) OutAt = Seconds + Left;
            else if (OutAt == null) OutAt = Seconds;
        }

        public bool OutBy(double at)
        {
            return OutAt != null && OutAt.Value <= at;
        }
    }
}
