using System;
using System.Linq;
using GameReaderCommon;

namespace Pitrig.SimHub
{
    internal static class SessionComputations
    {
        private const string Iracing = TelemetryCatalog.GameIracing;
        private const string IracingTimeLimited = "DataCorePlugin.GameRawData.CurrentSessionInfo.IsLimitedTime";
        private const double Unknown = 0;
        private const double Practice = 1;
        private const double Qualifying = 2;
        private const double Race = 3;
        private const double WarmUp = 4;
        private const double LaunchSpeedKmh = 10;
        private const int UnlimitedLaps = 1000;
        private const double LaunchClutchPercent = 50;
        private const string Reverse = "R";
        private const string SharedType = "Session.Type";

        private static readonly string[] GameCodes = { TelemetryCatalog.GameAcc, Iracing, TelemetryCatalog.GameLmu, TelemetryCatalog.GameAc, TelemetryCatalog.GameAcevo };

        private static readonly string[] PracticeWords = { "PRACTICE", "TEST", "HOT", "TIME ATTACK" };

        public static string SessionType(TelemetryState state)
        {
            if (state.Status == null) return null;
            var words = TeamLinq.FirstText(state, SharedType, (shared, name) => TeamLinq.Text(shared, name),
                    (own, name) => own.Status.SessionTypeName)?.Replace('_', ' ').ToUpperInvariant()
                .Split((char[])null, StringSplitOptions.RemoveEmptyEntries);
            if (words == null || words.Length == 0) return null;
            var first = words.Length > 1 && Initials(state.GameName).StartsWith(words[0], StringComparison.Ordinal) ? 1 : 0;
            return string.Join(" ", words, first, words.Length - first);
        }

        public static double? Kind(TelemetryState state)
        {
            if (state.Status == null) return null;
            var type = SessionType(state) ?? string.Empty;
            if (type.Contains("RACE")) return Race;
            if (type.Contains("QUALIF") || type.Contains("SUPERPOLE")) return Qualifying;
            if (type.Contains("WARM")) return WarmUp;
            return PracticeWords.Any(type.Contains) ? Practice : Unknown;
        }

        public static bool Racing(TelemetryState state)
        {
            return Kind(state) == Race;
        }

        public static bool? TimedSession(TelemetryState state)
        {
            var status = state.Status;
            if (status == null) return null;
            if (state.GameName == Iracing &&
                bool.TryParse(state.Manager.GetPropertyValue(IracingTimeLimited)?.ToString(), out var limited))
            {
                return limited;
            }
            if (TotalLaps(status) > 0) return false;
            return status.SessionTimeLeft > TimeSpan.Zero || state.TimedSessionSeen ? true : (bool?)null;
        }

        public static int TotalLaps(StatusDataBase status)
        {
            return status.TotalLaps > 0 && status.TotalLaps < UnlimitedLaps ? status.TotalLaps : 0;
        }

        public static bool? ShownAsTimed(TelemetryState state)
        {
            var timed = TimedSession(state);
            if (timed != null) return timed;
            var kind = Kind(state);
            return kind == Practice || kind == Qualifying ? true : (bool?)null;
        }

        public static int? GameCode(TelemetryState state)
        {
            if (state.Status == null) return null;
            return Array.IndexOf(GameCodes, state.GameName) + 1;
        }

        public static int? LaunchState(TelemetryState state)
        {
            var status = state.Status;
            if (status == null) return null;
            var waiting = Racing(state) && status.CompletedLaps == 0 && status.IsInPitLane <= 0 && status.IsInPit <= 0 &&
                          status.SpeedKmh <= LaunchSpeedKmh && status.Clutch > LaunchClutchPercent &&
                          status.Rpms > 0 && status.Gear != Reverse;
            return waiting ? 1 : 0;
        }

        private static string Initials(string game)
        {
            return new string((game ?? string.Empty).Where(char.IsUpper).ToArray());
        }
    }
}
