using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using GameReaderCommon;

namespace Pitrig.SimHub
{
    internal sealed partial class Standings
    {
        private const string FastestLap = "FASTEST LAP";
        private const string FastestInClass = "FASTEST IN CLASS";

        private static string[] Relative(List<Opponent> cars, Opponent player, Dictionary<string, int> indices)
        {
            var rows = new string[TableRows];
            var best = SessionBest(cars);
            var others = cars.Where(car => !car.IsPlayer && car.IsConnected && car.IsCarInGarage != true)
                .Select(car => new { Car = car, Offset = TrackOffset(car, player) })
                .Where(entry => entry.Offset != null)
                .ToList();
            var ahead = others.Where(entry => entry.Offset > 0).OrderBy(entry => entry.Offset).Take(TableAround).ToList();
            var behind = others.Where(entry => entry.Offset <= 0).OrderByDescending(entry => entry.Offset).Take(TableAround).ToList();
            rows[TableAround] = RelativeRow(player, "0.0", indices, best);
            for (var index = 0; index < ahead.Count; index += 1)
            {
                rows[TableAround - 1 - index] = RelativeRow(ahead[index].Car, RelativeGap(ahead[index].Car, true), indices, best);
            }
            for (var index = 0; index < behind.Count; index += 1)
            {
                rows[TableAround + 1 + index] = RelativeRow(behind[index].Car, RelativeGap(behind[index].Car, false), indices, best);
            }
            return rows;
        }

        private static double? TrackOffset(Opponent car, Opponent player)
        {
            var mine = player.TrackPositionPercent;
            var theirs = car.TrackPositionPercent;
            if (mine == null || theirs == null) return null;
            var offset = theirs.Value - mine.Value;
            if (offset > 0.5) offset -= 1;
            if (offset <= -0.5) offset += 1;
            return offset;
        }

        private static string RelativeGap(Opponent car, bool isAhead)
        {
            var gap = car.RelativeGapToPlayer;
            if (gap == null || double.IsNaN(gap.Value)) return null;
            var text = ShortGap(Math.Abs(gap.Value));
            return (isAhead ? "-" : "+") + text.Substring(1);
        }

        private static string RelativeRow(Opponent car, string gap, Dictionary<string, int> indices, TimeSpan best)
        {
            var described = Describe(car, Place, indices);
            return Join(TableNameColumn, described.Position, described.Class, described.ClassIndex ?? 1, described.Name, gap,
                LapText(car.LastLapTime), LapText(car.BestLapTime), car.IsPlayer ? 1 : 0, LastState(car, best),
                BestState(car, best));
        }

        private static string Fastest(List<Opponent> cars, Opponent player, Dictionary<string, int> indices)
        {
            var field = indices.Count > 1 ? cars.Where(car => car.CarClass == player.CarClass).ToList() : cars;
            var best = field.Where(car => car.BestLapTime > TimeSpan.Zero).OrderBy(car => car.BestLapTime).FirstOrDefault();
            if (best == null) return null;
            return Join(FastestNameColumn, indices.Count > 1 ? FastestInClass : FastestLap,
                Place(best) > 0 ? "P" + Place(best).ToString(CultureInfo.InvariantCulture) : null,
                Describe(best, Place, indices).Name, LapText(best.BestLapTime));
        }
    }
}
