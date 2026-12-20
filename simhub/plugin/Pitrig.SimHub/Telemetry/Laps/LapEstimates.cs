using System;

namespace Pitrig.SimHub
{
    internal static class LapEstimates
    {
        private const string SessionBestBased = "PersistantTrackerPlugin.EstimatedLapTime_SessionBestBasedSimhub";
        private const string AllTimeBestLiveDelta = "PersistantTrackerPlugin.AllTimeBestLiveDeltaSeconds";
        private const string SharedSessionBased = "LapTime.EstimatedSessionBestBased";
        private const string SharedAllTimeBased = "LapTime.EstimatedAllTimeBestBased";
        private const string SharedSessionDelta = "LapTime.SessionBestLiveDeltaSeconds";
        private const string SharedAllTimeDelta = "LapTime.AllTimeBestLiveDeltaSeconds";
        private const string SharedBest = "LapTime.Best";
        private const string SharedAllTimeBest = "LapTime.AllTimeBest";
        private const int RunningLap = 0;
        private const int FromSessionBest = 1;
        private const int FromAllTimeBest = 2;

        public static double? Seconds(TelemetryState state)
        {
            if (Computed.Seconds(state.Status?.BestLapTime) == null) return null;
            return Computed.Seconds(state.Manager.GetPropertyValue(SessionBestBased) as TimeSpan?);
        }

        public static double? DeltaSeconds(TelemetryState state)
        {
            return Seconds(state) - Computed.Seconds(state.Status?.BestLapTime);
        }

        public static double? ShownSeconds(TelemetryState state)
        {
            return Estimate(state, out _, out _);
        }

        public static double? ShownDeltaSeconds(TelemetryState state)
        {
            if (Estimate(state, out var allTime, out var shared) == null) return null;
            if (shared) return TeamLinq.Number(state, allTime ? SharedAllTimeDelta : SharedSessionDelta);
            return allTime ? Computed.Number(state.Manager.GetPropertyValue(AllTimeBestLiveDelta)) : DeltaSeconds(state);
        }

        public static double? ShownReference(TelemetryState state)
        {
            if (Estimate(state, out var allTime, out var shared) == null) return null;
            if (shared) return TeamLinq.Seconds(state, allTime ? SharedAllTimeBest : SharedBest);
            return Computed.Seconds(allTime ? state.Status?.AllTimeBest : state.Status?.BestLapTime);
        }

        public static int? Basis(TelemetryState state)
        {
            if (state.Status == null) return null;
            if (Estimate(state, out var allTime, out _) == null) return RunningLap;
            return allTime ? FromAllTimeBest : FromSessionBest;
        }

        public static double? DisplayMilliseconds(TelemetryState state)
        {
            var status = state.Status;
            if (status == null) return null;
            var seconds = Estimate(state, out _, out _) ?? (state.Laps.TimerStale ? 0 : status.CurrentLapTime.TotalSeconds);
            return seconds * 1000;
        }

        private static double? Estimate(TelemetryState state, out bool allTime, out bool shared)
        {
            allTime = false;
            var estimate = TeamLinq.First(state, current => TeamLinq.Seconds(current, SharedSessionBased),
                current => Seconds(current), out shared);
            if (estimate != null) return estimate;
            allTime = true;
            return TeamLinq.First(state, current => TeamLinq.Seconds(current, SharedAllTimeBased),
                current => AllTimeBestSeconds(current), out shared);
        }

        private static double? AllTimeBestSeconds(TelemetryState state)
        {
            var best = Computed.Seconds(state.Status?.AllTimeBest);
            var delta = Computed.Number(state.Manager.GetPropertyValue(AllTimeBestLiveDelta));
            return best + delta;
        }
    }
}
