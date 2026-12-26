using System;
using System.Collections.Generic;
using System.Linq;
using GameReaderCommon;

namespace Pitrig.SimHub
{
    internal static class TrackCars
    {
        public const int FieldCount = 4;

        private const int CarsPerField = 21;
        private const int CarUnits = 2048;
        private const int Player = 1;
        private const int Car = 2;
        private const int Ahead = 3;
        private const int Behind = 4;
        private const int Lapping = 5;
        private const int Lapped = 6;

        public static string[] Fields(TelemetryState state, out bool byPosition)
        {
            byPosition = false;
            var fields = new string[FieldCount];
            var status = state.Status;
            if (status == null) return fields;
            var player = state.Player;
            var opponents = (status.Opponents ?? new List<Opponent>())
                .Where(car => car.TrackPositionPercent.HasValue && car.IsConnected && car.IsCarInGarage != true)
                .ToList();
            var classes = Standings.ClassIndices(RacePlaces.Overall(status.Opponents));
            var racing = SessionComputations.Racing(state);
            var classmates = RacePlaces.Classmates(status.Opponents, player);
            var ahead = RacePlaces.Neighbour(classmates, player, -1);
            var behind = RacePlaces.Neighbour(classmates, player, 1);
            var here = player?.TrackPositionPercent ?? status.TrackPositionPercent;
            var ordered = opponents
                .OrderBy(car => Standings.Place(car) > 0 ? 0 : 1)
                .ThenBy(Standings.Place)
                .ThenBy(car => car.Id, StringComparer.Ordinal)
                .ToList();
            var places = ordered.Select(Standings.Place).ToList();
            var entries = ordered
                .Select(car => Encode(car.TrackPositionPercent.Value, car.IsCarInPitLane,
                    car.IsPlayer ? Player : Role(car, player, racing, ahead, behind, here), ClassOf(car, classes)))
                .ToList();
            var playerMissing = player?.IsCarInGarage != true && !opponents.Any(car => car.IsPlayer);
            if (playerMissing)
            {
                var standing = player == null ? 0 : Standings.Place(player);
                var place = standing > 0 ? Math.Min(entries.Count, standing - 1) : entries.Count;
                entries.Insert(place, Encode(status.TrackPositionPercent, status.IsInPitLane > 0, Player, 0));
                places.Insert(place, standing);
            }
            byPosition = !places.Take(FieldCount * CarsPerField).Where((place, index) => place != index + 1).Any();
            for (var field = 0; field < FieldCount; field += 1)
            {
                var text = string.Concat(entries.Skip(field * CarsPerField).Take(CarsPerField));
                fields[field] = text.Length == 0 ? null : text;
            }
            return fields;
        }

        private static int Role(Opponent car, Opponent player, bool racing, Opponent ahead, Opponent behind, double here)
        {
            if (player == null) return Car;
            if (ReferenceEquals(car, ahead)) return Ahead;
            if (ReferenceEquals(car, behind)) return Behind;
            if (!racing || !car.CurrentLapHighPrecision.HasValue || !player.CurrentLapHighPrecision.HasValue) return Car;
            var laps = LapsAway(car.CurrentLapHighPrecision.Value - player.CurrentLapHighPrecision.Value,
                car.TrackPositionPercent.Value - here);
            if (laps >= 1) return Lapping;
            return laps <= -1 ? Lapped : Car;
        }

        private static double LapsAway(double distance, double spacing)
        {
            var nearest = spacing - Math.Floor(spacing + 0.5);
            return Math.Round(distance - nearest);
        }

        private static int ClassOf(Opponent car, Dictionary<string, int> classes)
        {
            return car.CarClass != null && classes.TryGetValue(car.CarClass, out var index) ? index : 0;
        }

        private static string Encode(double fraction, bool pitLane, int role, int carClass)
        {
            var packed = ((TrackOutlineEncoder.Fraction(fraction, CarUnits)) << 1) | (pitLane ? 1 : 0);
            return new string(new[]
            {
                TrackOutlineEncoder.Digit(packed >> 6),
                TrackOutlineEncoder.Digit(packed),
                TrackOutlineEncoder.Digit(role * 8 + Math.Min(carClass, 4))
            });
        }
    }
}
