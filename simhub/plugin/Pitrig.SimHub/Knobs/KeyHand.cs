namespace Pitrig.SimHub
{
    internal sealed class KeyHand
    {
        private const double RetryMs = 50;

        private int held;
        private double holdMs;
        private double pressedAt;
        private double releasedAt = double.NegativeInfinity;

        public bool Holding => held != 0;

        public bool Ready(double now, double gapMs)
        {
            return held == 0 && now - releasedAt >= gapMs;
        }

        public void Press(int key, double now, double hold)
        {
            held = key;
            holdMs = hold;
            pressedAt = now;
            if (!GameKey.Send(key, true)) Empty(now);
        }

        public bool Update(double now)
        {
            return held != 0 && now - pressedAt >= holdMs && Release(now);
        }

        public bool Release(double now)
        {
            if (held == 0) return true;
            if (GameKey.Send(held, false))
            {
                Empty(now);
                return true;
            }
            pressedAt = now;
            holdMs = RetryMs;
            return false;
        }

        private void Empty(double now)
        {
            held = 0;
            releasedAt = now;
        }
    }
}
