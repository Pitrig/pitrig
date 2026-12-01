using System;
using System.Linq;
using GameReaderCommon;

namespace Pitrig.SimHub
{
    internal static class RaceComputations
    {
        private const int LeaderPosition = 1;
        private const string RaceSession = "race";
        public static int? ClassPosition(TelemetryState state)
        {
            var opponents = state.Status?.Opponents;
            if (opponents == null) return null;
            var row = state.Status.PlayerLeaderboardPosition - 1;
            if (row < 0 || row >= opponents.Count) return null;
            var carClass = opponents[row].CarClass;
            return 1 + opponents.Take(row).Count(car => car.CarClass == carClass);
        }

        public static double? NeighbourGap(TelemetryState state, int offset)
        {
            var position = state.Player?.Position;
            return position == null ? null : Gap(state, position + offset);
        }

        public static double? LeaderGap(TelemetryState state)
        {
            var position = state.Player?.Position;
            if (position == null) return null;
            return position == LeaderPosition ? 0 : Gap(state, LeaderPosition);
        }

        public static int? StartingPosition(TelemetryState state)
        {
            var position = state.Player?.StartPosition;
            return position > 0 ? position : null;
        }

        public static int? PositionsGained(TelemetryState state)
        {
            var start = StartingPosition(state);
            var position = state.Player?.Position;
            return start == null || !(position > 0) ? null : start - position;
        }

        public static int? ClassPositionsGained(TelemetryState state)
        {
            var player = state.Player;
            var opponents = state.Status?.Opponents;
            if (player == null || opponents == null || !(player.Position > 0) || !(player.StartPosition > 0)) return null;
            var classmates = opponents.Where(car => !car.IsPlayer && car.CarClass == player.CarClass).ToList();
            var startedAhead = classmates.Count(car => car.StartPosition > 0 && car.StartPosition < player.StartPosition);
            var nowAhead = classmates.Count(car => car.Position > 0 && car.Position < player.Position);
            return startedAhead - nowAhead;
        }

        private static double? Gap(TelemetryState state, int? position)
        {
            var opponent = state.Status.Opponents.FirstOrDefault(candidate => candidate.Position == position);
            if (opponent == null) return null;
            var gap = Racing(state.Status)
                ? opponent.GaptoPlayer
                : Computed.Seconds(state.Player.BestLapTime) - Computed.Seconds(opponent.BestLapTime);
            return gap == null ? (double?)null : Math.Abs(gap.Value);
        }

        private static bool Racing(StatusDataBase status)
        {
            return status.SessionTypeName?.IndexOf(RaceSession, StringComparison.OrdinalIgnoreCase) >= 0;
        }
    }
}
