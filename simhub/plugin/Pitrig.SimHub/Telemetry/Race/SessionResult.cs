namespace Pitrig.SimHub
{
    internal sealed class SessionResult
    {
        private const double UpdateIntervalMs = 1000;

        private double updatedAt = double.NegativeInfinity;
        private int? classPosition;
        private int? classPositionsGained;
        private int? lastLapStatus;
        private int? bestLapStatus;

        public void Reset()
        {
            updatedAt = double.NegativeInfinity;
            classPosition = null;
            classPositionsGained = null;
            lastLapStatus = null;
            bestLapStatus = null;
        }

        public void Update(TelemetryState state)
        {
            lastLapStatus = TimingComputations.LastLapStatus(state);
            bestLapStatus = TimingComputations.BestLapStatus(state);
            if (state.Now - updatedAt < UpdateIntervalMs) return;
            updatedAt = state.Now;
            var position = RaceComputations.ClassPosition(state);
            if (position == null) return;
            classPosition = position;
            classPositionsGained = RaceComputations.ClassPositionsGained(state);
        }

        public int? ClassPosition(TelemetryState state)
        {
            return state.Status == null ? classPosition : RaceComputations.ClassPosition(state);
        }

        public int? ClassPositionsGained(TelemetryState state)
        {
            return state.Status == null ? classPositionsGained : RaceComputations.ClassPositionsGained(state);
        }

        public int? LastLapStatus(TelemetryState state)
        {
            return state.Status == null ? lastLapStatus : TimingComputations.LastLapStatus(state);
        }

        public int? BestLapStatus(TelemetryState state)
        {
            return state.Status == null ? bestLapStatus : TimingComputations.BestLapStatus(state);
        }
    }
}
