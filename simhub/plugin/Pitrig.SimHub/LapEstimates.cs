using System;
using System.Globalization;

namespace Pitrig.SimHub
{
    internal static class LapEstimates
    {
        private const string SessionBestBased = "PersistantTrackerPlugin.EstimatedLapTime_SessionBestBasedSimhub";
        private const string AllTimeBestLiveDelta = "PersistantTrackerPlugin.AllTimeBestLiveDeltaSeconds";
        private const string LovelySessionBestBased = "LovelyPlugin.TeamLINQ.LapTime.EstimatedSessionBestBased";
        private const string LovelyAllTimeBestBased = "LovelyPlugin.TeamLINQ.LapTime.EstimatedAllTimeBestBased";
        private const int RunningLap = 0;
        private const int FromSessionBest = 1;
        private const int FromAllTimeBest = 2;

        public static double? Seconds(TelemetryState state)
        {
            if (state.Status == null) return null;
            return Computed.Seconds(state.Manager.GetPropertyValue(SessionBestBased) as TimeSpan?);
        }

        public static double? DeltaSeconds(TelemetryState state)
        {
            return Seconds(state) - Computed.Seconds(state.Status?.BestLapTime);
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
            return (state.UseTeamLinq ? Lovely(state, LovelySessionBestBased) : null) ?? Seconds(state);
        }

        private static double? AllTimeBestSeconds(TelemetryState state)
        {
            if (state.UseTeamLinq && Lovely(state, LovelyAllTimeBestBased) is double lovely) return lovely;
            var best = Computed.Seconds(state.Status.AllTimeBest);
            var delta = Computed.Number(state.Manager.GetPropertyValue(AllTimeBestLiveDelta));
            return best + delta;
        }

        private static double? Lovely(TelemetryState state, string property)
        {
            var raw = state.Manager.GetPropertyValue(property);
            if (raw is TimeSpan span) return span > TimeSpan.Zero ? span.TotalSeconds : (double?)null;
            if (raw == null || !double.TryParse(Convert.ToString(raw, CultureInfo.InvariantCulture),
                    NumberStyles.Float, CultureInfo.InvariantCulture, out var milliseconds)) return null;
            return milliseconds > 0 ? milliseconds / 1000 : (double?)null;
        }
    }
}
