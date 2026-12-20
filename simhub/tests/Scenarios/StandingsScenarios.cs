using System.Collections.Generic;
using System.Linq;

namespace Pitrig.SimHub.Tests
{
    internal static class StandingsScenarios
    {
        private const int PlayerCell = 7;

        private static readonly FieldComputation[] Table =
        {
            FieldComputation.StandingsTable1, FieldComputation.StandingsTable2, FieldComputation.StandingsTable3,
            FieldComputation.StandingsTable4, FieldComputation.StandingsTable5, FieldComputation.StandingsTable6,
            FieldComputation.StandingsTable7, FieldComputation.StandingsTable8, FieldComputation.StandingsTable9,
            FieldComputation.StandingsTable10, FieldComputation.StandingsTable11
        };

        public static IEnumerable<Scenario> All => new[]
        {
            new Scenario("in a single-class race the class position is the position, also after a pass (0.3.0, 0.6.0)",
                SingleClass),
            new Scenario("the standings keep your row when you are last of 11 or more cars (0.6.0)", LastOfTwelve),
            new Scenario("class places follow the live order when a classmate passes mid-lap (0.6.0)", PassMidLap)
        };

        private static void SingleClass()
        {
            var player = new Car("player", 100, player: true);
            var starter = new Car("starter", 110) { FirstLapSeconds = 95 };
            var race = new Race(new[] { new Car("fast", 98), starter, player }, sessionSeconds: 1230);
            race.RunTo(player, 1.9);
            Check.Near(race.Value(FieldComputation.ClassPosition), 2, 0, "class position after passing a car mid-lap");
        }

        private static void LastOfTwelve()
        {
            var player = new Car("player", 110, player: true);
            var rivals = Enumerable.Range(1, 11).Select(index => new Car("rival" + index, 100 + index / 10.0));
            var race = new Race(rivals.Append(player), sessionSeconds: 1800);
            race.RunTo(player, 2.5);
            var rows = Table.Select(race.Text).ToList();
            if (rows.Any(row => row?.Split('|').ElementAtOrDefault(PlayerCell) == "1")) return;
            throw new ScenarioFailure("no standings row is the player's: " + string.Join(" / ", rows));
        }

        private static void PassMidLap()
        {
            var player = new Car("player", 100, player: true);
            var chaser = new Car("chaser", 95) { FirstLapSeconds = 103 };
            var cars = new[] { new Car("prototype", 90, carClass: "LMP2"), player, chaser, new Car("tail", 110) };
            var race = new Race(cars, sessionSeconds: 1800);
            race.RunTo(player, 1.9);
            Check.Near(race.Value(FieldComputation.ClassPosition), 2, 0, "class position after the chaser passes, before the line");
            var leader = race.Text(FieldComputation.ClassStandingsLeaderRow);
            if (leader?.Split('|')[0] != "CHASER") throw new ScenarioFailure("class leader row is " + leader);
            var rival = race.Text(FieldComputation.ClassOpponentsBehindRow);
            if (rival?.Split('|')[2] != "tail") throw new ScenarioFailure("class rival behind row is " + rival);
        }
    }
}
