using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using GameReaderCommon;

namespace Pitrig.SimHub
{
    internal sealed partial class Standings
    {
        private static string[] Table(List<Opponent> cars, Opponent player, Dictionary<string, int> indices, bool racing,
            int shownRows)
        {
            var rows = new string[TableRows];
            if (cars.Count == 0) return rows;
            var leader = cars[0];
            var best = SessionBest(cars);
            var place = Place(player);
            var scroll = place <= TableAround + 1
                ? 1
                : Math.Max(1, Math.Min(place - TableAround, cars.Count - (shownRows - 1)));
            rows[0] = TableRow(leader, null, leader, indices, racing, best);
            for (var row = 1; row < TableRows; row += 1)
            {
                var index = scroll + row - 1;
                rows[row] = index < cars.Count ? TableRow(cars[index], cars[index - 1], leader, indices, racing, best) : null;
            }
            return rows;
        }

        private static string TableRow(Opponent car, Opponent above, Opponent leader, Dictionary<string, int> indices, bool racing,
            TimeSpan best)
        {
            var described = Describe(car, Place, indices);
            return Join(TableNameColumn, described.Position, described.Class, described.ClassIndex ?? 1, described.Name,
                TableGap(car, above, leader, racing), LapText(car.LastLapTime), LapText(car.BestLapTime),
                car.IsPlayer ? 1 : 0, LastState(car, best), BestState(car, best));
        }

        private static TimeSpan SessionBest(List<Opponent> cars)
        {
            return cars.Where(car => car.BestLapTime > TimeSpan.Zero).Select(car => car.BestLapTime)
                .DefaultIfEmpty(TimeSpan.Zero).Min();
        }

        private static int BestState(Opponent car, TimeSpan best)
        {
            return LapState(car.BestLapTime, best);
        }

        private static int LastState(Opponent car, TimeSpan best)
        {
            return LapState(car.LastLapTime, best);
        }

        private static int LapState(TimeSpan lap, TimeSpan sessionFastest)
        {
            if (lap <= TimeSpan.Zero) return 0;
            return sessionFastest > TimeSpan.Zero && lap <= sessionFastest ? 2 : 1;
        }

        private static string TableGap(Opponent car, Opponent above, Opponent leader, bool racing)
        {
            if (racing)
            {
                if (above == null) return car.CurrentLap.HasValue ? "L" + car.CurrentLap.Value.ToString(CultureInfo.InvariantCulture) : null;
                var interval = car.GaptoLeader - above.GaptoLeader;
                return interval.HasValue ? ShortGap(interval.Value) : null;
            }
            if (ReferenceEquals(car, leader)) return LapText(car.BestLapTime);
            var delta = Computed.Seconds(car.BestLapTime) - Computed.Seconds(leader.BestLapTime);
            return delta > 0 ? "+" + Magnitude(delta.Value, "0.000", "0.00", "0.0") : null;
        }

        private static string ShortGap(double seconds)
        {
            var size = Math.Abs(seconds);
            var text = size < 10 ? size.ToString("0.00", CultureInfo.InvariantCulture)
                : size < 100 ? size.ToString("0.0", CultureInfo.InvariantCulture)
                : size.ToString("0", CultureInfo.InvariantCulture);
            return (seconds < 0 ? "-" : "+") + text;
        }

        private static string Magnitude(double seconds, string small, string medium, string large)
        {
            var format = seconds < 10 ? small : seconds < 100 ? medium : seconds < 1000 ? large : "0";
            return seconds.ToString(format, CultureInfo.InvariantCulture);
        }

        private static string LapText(TimeSpan lap)
        {
            if (lap <= TimeSpan.Zero) return null;
            return ((int)lap.TotalMinutes).ToString(CultureInfo.InvariantCulture) + ":" +
                lap.Seconds.ToString("00", CultureInfo.InvariantCulture) + "." +
                lap.Milliseconds.ToString("000", CultureInfo.InvariantCulture);
        }
    }
}
