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
            var place = RacePlaces.PlaceIn(RacePlaces.Classmates(state.Status?.Opponents, state.Player), state.Player);
            return place > 0 ? place : (int?)null;
        }

        public static double? NeighbourGap(TelemetryState state, int offset)
        {
            var ordered = RacePlaces.Overall(state.Status?.Opponents);
            if (RacePlaces.PlaceIn(ordered, state.Player) <= 0) return null;
            return Gap(state, RacePlaces.Neighbour(ordered, state.Player, offset));
        }

        public static double? LeaderGap(TelemetryState state)
        {
            var ordered = RacePlaces.Overall(state.Status?.Opponents);
            var place = RacePlaces.PlaceIn(ordered, state.Player);
            if (place <= 0) return null;
            return place == LeaderPosition ? 0 : Gap(state, ordered[0]);
        }

        public static int? StartingPosition(TelemetryState state)
        {
            var position = state.Player?.StartPosition;
            return position > 0 ? position : null;
        }

        public static int? PositionsGained(TelemetryState state)
        {
            var start = StartingPosition(state);
            var position = RacePlaces.PlaceIn(RacePlaces.Overall(state.Status?.Opponents), state.Player);
            return start == null || position <= 0 ? null : start - position;
        }

        public static int? ClassPositionsGained(TelemetryState state)
        {
            var player = state.Player;
            var opponents = state.Status?.Opponents;
            var place = RacePlaces.PlaceIn(RacePlaces.Classmates(opponents, player), player);
            if (place <= 0 || !(player.StartPosition > 0)) return null;
            var startedAhead = opponents.Count(car => !car.IsPlayer && car.CarClass == player.CarClass &&
                car.StartPosition > 0 && car.StartPosition < player.StartPosition);
            return startedAhead - (place - 1);
        }

        private static double? Gap(TelemetryState state, Opponent opponent)
        {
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
