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
            new Scenario("class places follow the live order when a classmate passes mid-lap (0.6.0)", PassMidLap),
            new Scenario("a row too long for the board loses letters of the name, not its last columns (0.6.6)", LongName),
            new Scenario("the class place, the places gained in class, the last pit stop and the lap colours outlive the game (0.6.6)",
                ClosedGame)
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

        private static void LongName()
        {
            var player = new Car("player", 120, player: true, carClass: "LMP2");
            var rival = new Car("Константинопольский", 119, carClass: "LMP2");
            var race = new Race(new[] { rival, player, new Car("tail", 130) }, sessionSeconds: 1800);
            race.RunTo(player, 1.9);
            var field = TelemetryCatalog.Fields.First(entry => entry.Computation == FieldComputation.ClassOpponentsAheadRow);
            var whole = race.Text(FieldComputation.ClassOpponentsAheadRow);
            var sent = FieldReader.Read(race.State, field);
            var cells = sent?.Split('|');
            if (sent == whole && cells?.Length == 10 && cells[9].Length > 0 && rival.Id.StartsWith(cells[2]) &&
                cells[2].Length > 0) return;
            throw new ScenarioFailure("class rival ahead row is " + sent);
        }

        private static void ClosedGame()
        {
            var player = new Car("player", 100, player: true) { FirstLapSeconds = 99.5 };
            var starter = new Car("starter", 110) { FirstLapSeconds = 95 };
            var cars = new[] { new Car("prototype", 90, carClass: "LMP2"), new Car("fast", 98), starter, player };
            var race = new Race(cars, sessionSeconds: 1800) { PitLane = (150, 175) };
            race.RunTo(player, 0.9);
            Check.Near(race.Value(FieldComputation.ClassPosition), 3, 0, "class position in the first lap");
            race.RunTo(player, 2);
            race.Close();
            Check.Near(race.Value(FieldComputation.ClassPosition), 2, 0, "class position after the game closes");
            Check.Near(race.Value(FieldComputation.ClassPositionsGained), 1, 0, "places gained in class after the game closes");
            Check.Near(race.Value(FieldComputation.PitStopTime), 25000, 200, "last pit stop after the game closes");
            Check.Near(race.Value(FieldComputation.LastLapStatus), TimingComputations.StatusSlower, 0,
                "last lap status after the game closes");
            Check.Near(race.Value(FieldComputation.BestLapStatus), TimingComputations.StatusPersonalBest, 0,
                "best lap status after the game closes");
            race.SessionType = "PRACTICE";
            race.Leaderboard = false;
            race.RunUntil(race.Seconds);
            race.Close();
            Check.Empty(race.Raw(FieldComputation.ClassPosition), "class position after a session without a leaderboard");
            Check.Empty(race.Raw(FieldComputation.PitStopTime), "last pit stop after a session without one");
            Check.Near(race.Value(FieldComputation.LastLapStatus), TimingComputations.StatusSlower, 0,
                "last lap status after a session without a leaderboard");
            Check.Near(race.Value(FieldComputation.BestLapStatus), TimingComputations.StatusPersonalBest, 0,
                "best lap status after a session without a leaderboard");
            race.State.Reset();
            Check.Empty(race.Raw(FieldComputation.LastLapStatus), "last lap status after a change of game");
            Check.Empty(race.Raw(FieldComputation.BestLapStatus), "best lap status after a change of game");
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
