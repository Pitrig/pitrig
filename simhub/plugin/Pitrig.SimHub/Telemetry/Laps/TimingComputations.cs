using System;
using GameReaderCommon;

namespace Pitrig.SimHub
{
    internal static class TimingComputations
    {
        internal const int StatusNone = 0;
        internal const int StatusSlower = 1;
        internal const int StatusPersonalBest = 2;
        internal const int StatusSessionBest = 3;
        private const int StatusInvalid = 4;
        private const string AllTimeBestLiveDelta = "PersistantTrackerPlugin.AllTimeBestLiveDeltaSeconds";
        private const string SharedAllTimeDelta = "LapTime.AllTimeBestLiveDeltaSeconds";

        public static double? LiveDelta(TelemetryState state)
        {
            return LapEstimates.ShownDeltaSeconds(state) * 1000;
        }

        public static double? AllTimeLiveDelta(TelemetryState state)
        {
            if (Computed.Seconds(state.Status?.AllTimeBest) == null) return null;
            return TeamLinq.First(state, SharedAllTimeDelta, (shared, name) => TeamLinq.Signed(shared, name),
                (own, name) => Computed.Number(own.Manager.GetPropertyValue(AllTimeBestLiveDelta))) * 1000;
        }

        public static double? LiveDeltaSeconds(TelemetryState state)
        {
            return LapEstimates.DeltaSeconds(state);
        }

        public static double? EstimatedLapTime(TelemetryState state)
        {
            return LapEstimates.ShownSeconds(state) * 1000;
        }

        public static TimeSpan? SessionBestLap(StatusDataBase status)
        {
            var best = status?.BestLapSameClassOpponent?.BestLapTime;
            return best > TimeSpan.Zero ? best : null;
        }

        public static double? SessionBestDelta(TelemetryState state)
        {
            return (LapEstimates.Seconds(state) - Computed.Seconds(SessionBestLap(state.Status))) * 1000;
        }

        public static double? LastLapDeltaBest(TelemetryState state)
        {
            var status = state.Status;
            if (status == null) return null;
            var last = Computed.Seconds(status.LastLapTime);
            var best = BestSeconds(status);
            if (last == null || best == null) return null;
            if (Thousandths(last) != Thousandths(best)) return (last - best) * 1000;
            return (last - state.Laps.PreviousBestSeconds) * 1000;
        }

        public static int? DeltaStatus(TelemetryState state)
        {
            var status = state.Status;
            if (status == null) return null;
            var reference = LapEstimates.ShownReference(state);
            return Grade(reference + LapEstimates.ShownDeltaSeconds(state) ?? LapEstimates.ShownSeconds(state), reference,
                OverallBestSeconds(status), state.Validity.Invalid(state));
        }

        public static int? LastLapStatus(TelemetryState state)
        {
            var status = state.Status;
            if (status == null) return null;
            return Grade(Computed.Seconds(status.LastLapTime), BestSeconds(status), OverallBestSeconds(status),
                state.Validity.LastLapInvalid);
        }

        public static int? BestLapStatus(TelemetryState state)
        {
            var status = state.Status;
            if (status == null) return null;
            return Grade(BestSeconds(status), BestSeconds(status), OverallBestSeconds(status), false);
        }

        public static int? Grade(double? seconds, double? ownBest, double? overallBest, bool? invalid)
        {
            if (invalid == true) return StatusInvalid;
            var time = Thousandths(seconds);
            if (time == null) return null;
            if (time <= Thousandths(overallBest)) return StatusSessionBest;
            var own = Thousandths(ownBest);
            if (own == null) return null;
            return time <= own ? StatusPersonalBest : StatusSlower;
        }

        public static double? LapsRemaining(TelemetryState state)
        {
            return state.Status == null ? null : state.Target.Laps;
        }

        public static double? DistanceRemaining(StatusDataBase status)
        {
            var length = status?.TrackLength ?? 0;
            var position = status?.TrackPositionPercent ?? double.NaN;
            if (!(length > 0) || double.IsNaN(position)) return null;
            return length * (1 - Math.Min(Math.Max(position, 0), 1));
        }

        public static double? LapSeconds(TelemetryState state)
        {
            return BestSeconds(state.Status) ?? state.Laps.CleanLapSeconds ?? Computed.Seconds(state.Status?.AllTimeBest);
        }

        private static double? BestSeconds(StatusDataBase status)
        {
            return Computed.Seconds(status?.BestLapTime);
        }

        private static double? OverallBestSeconds(StatusDataBase status)
        {
            return Computed.Seconds(SessionBestLap(status));
        }

        private static double? Thousandths(double? seconds)
        {
            return seconds == null ? (double?)null : Math.Round(seconds.Value * 1000);
        }
    }
}
