using System;

namespace Pitrig.SimHub
{
    internal sealed class KeyPace
    {
        public const double CarefulMs = 50;

        private const double FirstMs = 14;
        private const double FastestMs = 8;
        private const double SlowestMs = 80;
        private const double FasterMs = 1;
        private const double MarginMs = 2;
        private const double Slower = 1.5;
        private const int TellingSeries = 3;
        private const int TrustedFrom = 20;
        private const int MaximumTrust = 40;

        private readonly GameKnobs stored;

        public KeyPace(GameKnobs stored)
        {
            this.stored = stored;
            if (!(stored.HoldMs >= FastestMs && stored.HoldMs <= SlowestMs)) stored.HoldMs = FirstMs;
            if (!(stored.ShortestHoldMs >= FastestMs && stored.ShortestHoldMs <= SlowestMs)) stored.ShortestHoldMs = FastestMs;
        }

        public double HoldMs => stored.HoldMs;

        public void Kept(int series)
        {
            if (series < TellingSeries) return;
            var next = Math.Max(stored.HoldMs - FasterMs, stored.ShortestHoldMs);
            stored.CleanSeries = next < stored.HoldMs ? 0 : Math.Min(stored.CleanSeries + 1, MaximumTrust);
            stored.HoldMs = next;
        }

        public void Lost()
        {
            if (stored.CleanSeries >= TrustedFrom)
            {
                stored.CleanSeries /= 2;
                return;
            }
            stored.CleanSeries = 0;
            stored.ShortestHoldMs = Math.Min(stored.HoldMs + MarginMs, SlowestMs);
            stored.HoldMs = Math.Min(stored.HoldMs * Slower, SlowestMs);
        }
    }
}
