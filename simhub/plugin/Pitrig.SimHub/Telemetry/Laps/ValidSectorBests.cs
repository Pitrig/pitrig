using System;

namespace Pitrig.SimHub
{
    internal sealed class ValidSectorBests
    {
        private const int SectorCount = 3;

        private readonly double?[] best = new double?[SectorCount];
        private double? lastLap;
        private bool primed;

        public void Reset()
        {
            Array.Clear(best, 0, SectorCount);
            lastLap = null;
            primed = false;
        }

        public double? Best(int sector)
        {
            return sector >= 1 && sector <= SectorCount ? best[sector - 1] : null;
        }

        public void Update(TelemetryState state)
        {
            if (state.GameName != SectorComputations.Lmu) return;
            var lap = SectorComputations.LmuLastLapSeconds(state);
            if (primed && lap != lastLap && lap > 0 && state.Validity.LastLapInvalid != true) Keep(state);
            lastLap = lap;
            primed = true;
        }

        private void Keep(TelemetryState state)
        {
            for (var sector = 1; sector <= SectorCount; sector += 1)
            {
                var split = SectorComputations.OwnLast(state, sector);
                if (split != null && !(best[sector - 1] <= split)) best[sector - 1] = split;
            }
        }
    }
}
