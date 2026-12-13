namespace Pitrig.SimHub
{
    internal sealed class PitStopTimer
    {
        private bool cameFromTrack;
        private double? stopMs;
        private double? lastTickAt;

        public double? LastMs { get; private set; }

        public void Reset()
        {
            cameFromTrack = false;
            stopMs = null;
            lastTickAt = null;
            LastMs = null;
        }

        public void Suspend()
        {
            lastTickAt = null;
        }

        public void Update(bool inPitLane, bool paused, double now)
        {
            var step = lastTickAt == null ? 0 : now - lastTickAt.Value;
            lastTickAt = now;
            if (paused)
            {
                cameFromTrack = false;
                return;
            }
            if (!inPitLane)
            {
                if (stopMs != null) LastMs = stopMs;
                stopMs = null;
                cameFromTrack = true;
                return;
            }
            if (stopMs != null) stopMs += step;
            else if (cameFromTrack) stopMs = 0;
            cameFromTrack = false;
        }
    }
}
