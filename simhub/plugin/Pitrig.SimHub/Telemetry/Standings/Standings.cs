using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using GameReaderCommon;

namespace Pitrig.SimHub
{
    internal sealed partial class Standings
    {
        private const int NameLength = 12;
        private const int CarLength = 22;
        private const int ClassLength = 4;
        private const int ClassColours = 4;
        private const int PlaceNameColumn = 1;
        private const int TableNameColumn = 3;
        private const int FastestNameColumn = 2;

        private static readonly Dictionary<FieldComputation, Func<Standings, string>> Rows =
            new Dictionary<FieldComputation, Func<Standings, string>>
            {
                { FieldComputation.StandingsLeaderRow, s => Join(0, s.overall.Leader.Name, s.overall.Leader.Car, s.overall.Leader.Class, s.overall.Leader.ClassIndex, s.overall.Leader.LastLap) },
                { FieldComputation.StandingsAheadRow, s => Join(PlaceNameColumn, s.overall.Ahead.Position, s.overall.Ahead.Name, s.overall.Ahead.Car, s.overall.Ahead.Class, s.overall.Ahead.ClassIndex, s.overall.Ahead.Gap) },
                { FieldComputation.StandingsPlayerRow, s => Join(PackedRow.NoName, s.overall.Player.Class, s.overall.Player.ClassIndex, s.overall.Player.Car, s.overall.Player.Gap) },
                { FieldComputation.StandingsBehindRow, s => Join(PlaceNameColumn, s.overall.Behind.Position, s.overall.Behind.Name, s.overall.Behind.Car, s.overall.Behind.Class, s.overall.Behind.ClassIndex, s.overall.Behind.Gap) },
                { FieldComputation.ClassStandingsLeaderRow, s => Join(0, s.inClass.Leader.Name, s.inClass.Leader.Car, s.inClass.Leader.LastLap) },
                { FieldComputation.ClassStandingsAheadRow, s => Join(PlaceNameColumn, s.inClass.Ahead.Position, s.inClass.Ahead.Name, s.inClass.Ahead.Car, s.inClass.Ahead.Gap, s.inClass.Ahead.Interval) },
                { FieldComputation.ClassStandingsPlayerRow, s => Join(PackedRow.NoName, s.inClass.Player.Gap) },
                { FieldComputation.ClassStandingsBehindRow, s => Join(PlaceNameColumn, s.inClass.Behind.Position, s.inClass.Behind.Name, s.inClass.Behind.Car, s.inClass.Behind.Gap, s.inClass.Behind.Interval) },
                { FieldComputation.StandingsTable1, s => s.table[0] },
                { FieldComputation.StandingsTable2, s => s.table[1] },
                { FieldComputation.StandingsTable3, s => s.table[2] },
                { FieldComputation.StandingsTable4, s => s.table[3] },
                { FieldComputation.StandingsTable5, s => s.table[4] },
                { FieldComputation.StandingsTable6, s => s.table[5] },
                { FieldComputation.StandingsTable7, s => s.table[6] },
                { FieldComputation.StandingsTable8, s => s.table[7] },
                { FieldComputation.StandingsTable9, s => s.table[8] },
                { FieldComputation.StandingsTable10, s => s.table[9] },
                { FieldComputation.StandingsTable11, s => s.table[10] },
                { FieldComputation.RelativeTable1, s => s.relative[0] },
                { FieldComputation.RelativeTable2, s => s.relative[1] },
                { FieldComputation.RelativeTable3, s => s.relative[2] },
                { FieldComputation.RelativeTable4, s => s.relative[3] },
                { FieldComputation.RelativeTable5, s => s.relative[4] },
                { FieldComputation.RelativeTable6, s => s.relative[5] },
                { FieldComputation.RelativeTable7, s => s.relative[6] },
                { FieldComputation.RelativeTable8, s => s.relative[7] },
                { FieldComputation.RelativeTable9, s => s.relative[8] },
                { FieldComputation.RelativeTable10, s => s.relative[9] },
                { FieldComputation.RelativeTable11, s => s.relative[10] },
                { FieldComputation.StandingsFastestRow, s => s.fastest }
            };

        private const int TableRows = 11;
        private const int TableAround = 5;

        private Board overall = new Board();
        private Board inClass = new Board();
        private string[] table = new string[TableRows];
        private string[] relative = new string[TableRows];
        private string fastest;
        private double refreshedAt = double.NaN;

        public static bool Covers(FieldComputation computation)
        {
            return Rows.ContainsKey(computation);
        }

        public object Value(TelemetryState state, FieldComputation computation)
        {
            if (!state.Now.Equals(refreshedAt)) Refresh(state);
            return Rows[computation](this);
        }

        private static string Join(int name, params object[] columns)
        {
            var cells = columns.Select(Cell).ToArray();
            return cells.All(string.IsNullOrEmpty) ? null : PackedRow.Join(cells, name);
        }

        private static string Cell(object value)
        {
            switch (value)
            {
                case null:
                    return string.Empty;
                case int whole:
                    return whole > 0 ? whole.ToString(CultureInfo.InvariantCulture) : string.Empty;
                case double number:
                    return number > 0 ? Math.Round(number).ToString(CultureInfo.InvariantCulture) : string.Empty;
                default:
                    return value.ToString();
            }
        }

        private void Refresh(TelemetryState state)
        {
            refreshedAt = state.Now;
            var player = state.Player;
            var opponents = state.Status?.Opponents;
            if (player == null || opponents == null)
            {
                overall = new Board();
                inClass = new Board();
                table = new string[TableRows];
                relative = new string[TableRows];
                fastest = null;
                return;
            }
            var racing = SessionComputations.Racing(state);
            var cars = opponents.Where(car => Place(car) > 0).OrderBy(Place).ToList();
            var indices = ClassIndices(cars);
            overall = Build(cars, player, Place, indices, racing, false);
            var classmates = RacePlaces.Classmates(cars, player);
            inClass = Build(classmates, player, car => RacePlaces.PlaceIn(classmates, car), indices, racing, true);
            fastest = Fastest(cars, player, indices);
            table = Table(cars, player, indices, racing, fastest == null ? TableRows : TableRows - 1);
            relative = Relative(cars, player, indices);
            if (fastest != null)
            {
                table[TableRows - 1] = null;
                relative[TableRows - 1] = null;
            }
        }

        private static Board Build(List<Opponent> cars, Opponent player, Func<Opponent, int> place,
            Dictionary<string, int> indices, bool racing, bool inClass)
        {
            var board = new Board();
            if (cars.Count == 0) return board;
            var leader = cars[0];
            var mine = place(player);
            var ahead = mine > 2 ? cars.FirstOrDefault(car => place(car) == mine - 1) : null;
            var behind = mine > 0 ? cars.FirstOrDefault(car => place(car) == mine + 1) : null;
            board.Leader = Describe(leader, place, indices);
            board.Leader.LastLap = Milliseconds(leader.LastLapTime);
            board.Ahead = Describe(ahead, place, indices);
            board.Ahead.Gap = GapToLeader(ahead, leader, racing, inClass);
            board.Ahead.Interval = Interval(ahead, player, racing);
            board.Player = Describe(player, place, indices);
            board.Player.Gap = GapToLeader(player, leader, racing, inClass);
            board.Behind = Describe(behind, place, indices);
            board.Behind.Gap = GapToLeader(behind, leader, racing, inClass);
            board.Behind.Interval = Interval(behind, player, racing);
            return board;
        }

        internal static int Place(Opponent car)
        {
            var live = Convert.ToInt32(car.LivePosition);
            return live > 0 ? live : car.Position;
        }

        private static Row Describe(Opponent car, Func<Opponent, int> place, Dictionary<string, int> indices)
        {
            if (car == null) return new Row();
            var position = place(car);
            return new Row
            {
                Position = position > 0 ? position : (int?)null,
                Name = Surname(car.Name),
                Car = Trim(car.CarName, CarLength),
                Class = ShortClass(car.CarClass),
                ClassIndex = car.CarClass != null && indices.TryGetValue(car.CarClass, out var index)
                    ? index
                    : (int?)null
            };
        }

        internal static Dictionary<string, int> ClassIndices(List<Opponent> cars)
        {
            var classes = cars.Where(car => !string.IsNullOrEmpty(car.CarClass))
                .GroupBy(car => car.CarClass)
                .Select(group => new
                {
                    Name = group.Key,
                    Best = group.Select(car => Computed.Seconds(car.BestLapTime)).Min(),
                    Front = group.Min(car => Place(car))
                })
                .ToList();
            var indices = new Dictionary<string, int>();
            if (classes.Count < 2) return indices;
            classes = classes.All(entry => entry.Best != null)
                ? classes.OrderBy(entry => entry.Best).ToList()
                : classes.OrderBy(entry => entry.Front).ToList();
            for (var rank = 0; rank < classes.Count; rank++)
            {
                indices[classes[rank].Name] = Math.Min(rank + 1, ClassColours);
            }
            return indices;
        }

        private static string GapToLeader(Opponent car, Opponent leader, bool racing, bool inClass)
        {
            if (car == null || ReferenceEquals(car, leader)) return null;
            if (racing)
            {
                var laps = inClass ? car.LapsToClassLeader : car.LapsToLeader;
                if (laps >= 1) return "+" + laps.Value.ToString(CultureInfo.InvariantCulture) + (laps == 1 ? " LAP" : " LAPS");
                return Signed(inClass ? car.GaptoClassLeader : car.GaptoLeader);
            }
            return Signed(Computed.Seconds(car.BestLapTime) - Computed.Seconds(leader.BestLapTime));
        }

        private static string Interval(Opponent car, Opponent player, bool racing)
        {
            if (car == null) return null;
            var gap = racing
                ? car.GaptoPlayer
                : Computed.Seconds(car.BestLapTime) - Computed.Seconds(player.BestLapTime);
            return gap == null ? null : Math.Abs(gap.Value).ToString("0.000", CultureInfo.InvariantCulture);
        }

        private static string Signed(double? seconds)
        {
            return seconds == null ? null : "+" + Math.Abs(seconds.Value).ToString("0.000", CultureInfo.InvariantCulture);
        }

        private static double? Milliseconds(TimeSpan lap)
        {
            return Computed.Seconds(lap) * 1000;
        }

        private static string Surname(string name)
        {
            var words = name?.Split((char[])null, StringSplitOptions.RemoveEmptyEntries);
            return words == null || words.Length == 0
                ? null
                : Trim(words[words.Length - 1].ToUpperInvariant(), NameLength);
        }

        internal static string ShortClass(string name)
        {
            if (string.IsNullOrWhiteSpace(name)) return null;
            var compact = new string(name.ToUpperInvariant().Where(char.IsLetterOrDigit).ToArray());
            if (compact.Contains("HYPER")) return "HYP";
            if (compact.Contains("GT3")) return "GT3";
            if (compact.Contains("GTE")) return "GTE";
            if (compact.Contains("GT4")) return "GT4";
            return Trim(compact, ClassLength);
        }

        private static string Trim(string text, int length)
        {
            if (string.IsNullOrWhiteSpace(text)) return null;
            var clean = text.Trim();
            return clean.Length > length ? clean.Substring(0, length) : clean;
        }

        private sealed class Board
        {
            public Row Leader = new Row();
            public Row Ahead = new Row();
            public Row Player = new Row();
            public Row Behind = new Row();
        }

        private sealed class Row
        {
            public int? Position;
            public string Name;
            public string Car;
            public string Class;
            public int? ClassIndex;
            public double? LastLap;
            public string Gap;
            public string Interval;
        }
    }
}
