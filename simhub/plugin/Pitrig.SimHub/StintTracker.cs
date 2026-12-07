using System;

namespace Pitrig.SimHub
{
    internal sealed class StintTracker
    {
        private const double RestartJumpSeconds = 5;

        private double? lastAt;
        private int startLap;
        private bool wasInPit;
        private TimeSpan timeLeft;

        public double TimeMs { get; private set; }

        public void Reset(int completedLaps)
        {
            TimeMs = 0;
            lastAt = null;
            startLap = completedLaps;
            wasInPit = false;
            timeLeft = TimeSpan.Zero;
        }

        public void Suspend()
        {
            lastAt = null;
        }

        public void Update(bool inPit, bool halted, int completedLaps, TimeSpan sessionTimeLeft, double now)
        {
            var restarted = timeLeft > TimeSpan.Zero &&
                            sessionTimeLeft.TotalSeconds - timeLeft.TotalSeconds > RestartJumpSeconds;
            if (restarted || (wasInPit && !inPit)) Reset(completedLaps);
            timeLeft = sessionTimeLeft;
            wasInPit = inPit;
            if (halted || inPit)
            {
                Suspend();
                return;
            }
            if (lastAt != null) TimeMs += now - lastAt.Value;
            lastAt = now;
        }

        public double Lap(int completedLaps)
        {
            return Math.Max(1, completedLaps - startLap + 1);
        }
    }
}
