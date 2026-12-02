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
            return SessionBestSeconds(state) ?? TeamLinq.Seconds(state, SharedAllTimeBased);
        }

        public static double? ShownDeltaSeconds(TelemetryState state)
        {
            return SessionDelta(state) ?? AllTimeDelta(state);
        }

        public static double? ShownReference(TelemetryState state)
        {
            return Computed.Seconds(SessionDelta(state) == null && AllTimeDelta(state) != null
                ? state.Status?.AllTimeBest
                : state.Status?.BestLapTime);
        }

        public static int? Basis(TelemetryState state)
        {
            if (state.Status == null) return null;
            if (SessionBestSeconds(state) != null) return FromSessionBest;
            return AllTimeBestSeconds(state) != null ? FromAllTimeBest : RunningLap;
        }

        public static double? DisplayMilliseconds(TelemetryState state)
        {
            var status = state.Status;
            if (status == null) return null;
            var seconds = SessionBestSeconds(state) ?? AllTimeBestSeconds(state) ??
                          (state.LapTimerStale ? 0 : status.CurrentLapTime.TotalSeconds);
            return seconds * 1000;
        }

        private static double? SessionBestSeconds(TelemetryState state)
        {
            return TeamLinq.Seconds(state, SharedSessionBased) ?? Seconds(state);
        }

        private static double? AllTimeBestSeconds(TelemetryState state)
        {
            if (TeamLinq.Seconds(state, SharedAllTimeBased) is double shared) return shared;
            var best = Computed.Seconds(state.Status.AllTimeBest);
            var delta = Computed.Number(state.Manager.GetPropertyValue(AllTimeBestLiveDelta));
            return best + delta;
        }

        private static double? SessionDelta(TelemetryState state)
        {
            return Shared(state, SharedSessionBased, SharedSessionDelta) ?? DeltaSeconds(state);
        }

        private static double? AllTimeDelta(TelemetryState state)
        {
            return Shared(state, SharedAllTimeBased, SharedAllTimeDelta);
        }

        private static double? Shared(TelemetryState state, string estimate, string delta)
        {
            return TeamLinq.Seconds(state, estimate) == null ? null : TeamLinq.Number(state, delta);
        }
    }
}
