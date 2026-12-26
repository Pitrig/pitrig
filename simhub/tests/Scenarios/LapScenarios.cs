using System;
using System.Collections.Generic;

namespace Pitrig.SimHub.Tests
{
    internal static class LapScenarios
    {
        private const string SessionEstimate = "PersistantTrackerPlugin.EstimatedLapTime_SessionBestBasedSimhub";
        private const string AllTimeDelta = "PersistantTrackerPlugin.AllTimeBestLiveDeltaSeconds";

        public static IEnumerable<Scenario> All => new[]
        {
            new Scenario("in a timed race laps left follow the leader, then read 1 and 0 (0.6.0)", FollowTheLeader),
            new Scenario("in a timed race laps left leave out the laps the leader will still gain on you (0.6.6)",
                () => FasterLeader(3600, 0)),
            new Scenario("in a race over laps laps left leave out the laps the leader gains on you (0.6.6)",
                () => FasterLeader(0, 20)),
            new Scenario("laps left hold through a lap and fuel to finish does not jump at the line (0.6.0)", NoFlicker),
            new Scenario("in the second lap of a timed race laps left come from the all-time best (0.6.0)", SlowStartLap),
            new Scenario("at a rolling start laps left do not jump between the green flag and the line (0.4.0)",
                RollingStart),
            new Scenario("laps left stay empty on the Assetto Corsa grid until the start (0.6.0)", AcGrid),
            new Scenario("the lap estimate waits for a best lap before it uses SimHub's session estimate (0.6.0)",
                EstimateBeforeBest)
        };

        private static void FollowTheLeader()
        {
            var leader = new Car("leader", 94);
            var player = new Car("player", 100, player: true);
            var race = new Race(new[] { leader, player }, sessionSeconds: 1310);
            for (var lap = 3; lap < 13; lap++)
            {
                race.RunTo(player, lap + 0.5);
                Check.Near(race.Value(FieldComputation.LapsRemaining), player.Finish.Value - lap, 0,
                    "laps left halfway round lap " + (lap + 1));
            }
            race.RunUntil(race.FlagSeconds + 10);
            Check.Near(race.Value(FieldComputation.LapsRemaining), 1, 0, "laps left once the leader finishes");
            race.RunUntil(player.SecondsAt(player.Finish.Value) + 10);
            Check.Near(race.Value(FieldComputation.LapsRemaining), 0, 0, "laps left once you finish");
        }

        private static void FasterLeader(double seconds, int laps)
        {
            var player = new Car("player", 118, player: true);
            var race = new Race(new[] { new Car("leader", 107), player }, seconds, laps);
            for (var lap = 3; lap < player.Finish; lap++)
            {
                race.RunTo(player, lap + 0.5);
                Check.Near(race.Value(FieldComputation.LapsRemaining), player.Finish.Value - lap, 0,
                    "laps left halfway round lap " + (lap + 1));
            }
        }

        private static void NoFlicker()
        {
            var leader = new Car("leader", 94);
            var player = new Car("player", 100, player: true);
            var race = new Race(new[] { leader, player }, sessionSeconds: 1230);
            race.RunTo(player, 3.5);
            var laps = player.Laps(race.Seconds);
            var shown = race.Value(FieldComputation.LapsRemaining);
            var fuel = race.Value(FieldComputation.FuelRequired);
            var step = race.FuelPerLap * race.FrameSeconds / player.LapSeconds;
            race.RunUntil(race.FlagSeconds - 1, () =>
            {
                var now = race.Value(FieldComputation.LapsRemaining);
                var completed = player.Laps(race.Seconds);
                if (completed == laps && now != shown)
                {
                    throw new ScenarioFailure("laps left changed from " + Check.Shown(shown) + " to " + Check.Shown(now) +
                        " inside lap " + (laps + 1));
                }
                var next = race.Value(FieldComputation.FuelRequired);
                if (next == null || fuel == null || Math.Abs(fuel.Value - next.Value - step) > step / 10 + 1e-9)
                {
                    throw new ScenarioFailure("fuel to finish went from " + Check.Shown(fuel) + " to " + Check.Shown(next) +
                        " at lap " + (completed + 1));
                }
                laps = completed;
                shown = now;
                fuel = next;
            });
        }

        private static void SlowStartLap()
        {
            var player = new Car("player", 100, player: true) { FirstLapSeconds = 120 };
            var race = new Race(new[] { player, new Car("rival", 101) { FirstLapSeconds = 121 } }, sessionSeconds: 1230)
            {
                AllTimeBest = 100
            };
            race.RunTo(player, 1.5);
            Check.Near(race.Value(FieldComputation.LapsRemaining), player.Finish.Value - 1, 0, "laps left halfway round lap 2");
        }

        private static void AcGrid()
        {
            var player = new Car("player", 100, player: true);
            var race = new Race(new[] { player, new Car("rival", 101) }, sessionSeconds: 1230)
            {
                Game = TelemetryCatalog.GameAc,
                GridSeconds = 60,
                AllTimeBest = 100
            };
            race.RunGrid(() => Check.Empty(race.Value(FieldComputation.LapsRemaining), "laps left on the grid"));
            race.RunTo(player, 0.5);
            Check.Near(race.Value(FieldComputation.LapsRemaining), player.Finish.Value, 0, "laps left halfway round lap 1");
        }

        private static void EstimateBeforeBest()
        {
            var player = new Car("player", 100, player: true);
            var race = new Race(new[] { player, new Car("rival", 101) }, sessionSeconds: 1230) { AllTimeBest = 99 };
            race.Manager.Properties[SessionEstimate] = TimeSpan.FromSeconds(140);
            race.Manager.Properties[AllTimeDelta] = 0.5;
            race.RunTo(player, 0.5);
            Check.Near(race.Value(FieldComputation.EstimatedLapTime), 99500, 0.5, "lap estimate halfway round lap 1");
            race.RunTo(player, 1.5);
            Check.Near(race.Value(FieldComputation.EstimatedLapTime), 140000, 0.5, "lap estimate halfway round lap 2");
        }

        private static void RollingStart()
        {
            var player = new Car("player", 100, player: true);
            var race = new Race(new[] { player, new Car("rival", 101) }, sessionSeconds: 1230)
            {
                GridSeconds = 100,
                Rolling = true,
                GreenSeconds = 10,
                AllTimeBest = 100
            };
            race.RunGrid(() =>
            {
                if (!race.Green) return;
                Check.Near(race.Value(FieldComputation.LapsRemaining), player.Finish.Value, 0,
                    "laps left between the green flag and the line");
            });
            race.RunTo(player, 0.5);
            Check.Near(race.Value(FieldComputation.LapsRemaining), player.Finish.Value, 0, "laps left halfway round lap 1");
        }
    }
}
