namespace Pitrig.SimHub
{
    internal sealed class PitStopTimer
    {
        private double? enteredAt;

        public double? LastMs { get; private set; }

        public void Reset()
        {
            enteredAt = null;
            LastMs = null;
        }

        public void Update(bool inPitLane, double now)
        {
            if (inPitLane)
            {
                if (enteredAt == null) enteredAt = now;
                return;
            }
            if (enteredAt == null) return;
            LastMs = now - enteredAt.Value;
            enteredAt = null;
        }
    }
}
