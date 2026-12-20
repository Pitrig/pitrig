using System;
using System.Collections.Generic;

namespace Pitrig.SimHub.Tests
{
    internal static class FuelScenarios
    {
        private const string SimHubLapsLeft = "DataCorePlugin.Computed.Fuel_RemainingLaps";
        private const string SimHubTimeLeft = "DataCorePlugin.Computed.Fuel_RemainingTime";

        public static IEnumerable<Scenario> All => new[]
        {
            new Scenario("in a timed race the fuel to finish counts the laps to the flag (0.5.0)", () => ToTheFlag(0)),
            new Scenario("a lap limit of 1000 counts as none, so the race runs on its clock (0.6.0)", () => ToTheFlag(1000)),
            new Scenario("fuel to finish leaves out the lap driven and reads 0 once you finish (0.6.0)", ZeroAtTheEnd),
            new Scenario("in the first lap of a race the fuel figures stay empty (0.6.0)", EmptyFirstLap)
        };

        private static void ToTheFlag(int lapLimit)
        {
            var player = new Car("player", 100, player: true);
            var race = new Race(new[] { player, new Car("rival", 101) }, sessionSeconds: 1230, totalLaps: lapLimit);
            for (var lap = 1; lap < player.Finish; lap++)
            {
                race.RunTo(player, lap + 0.5);
                var left = player.Finish.Value - player.Distance(race.Seconds);
                Check.Near(race.Value(FieldComputation.FuelRequired), left * race.FuelPerLap, 0.01,
                    "fuel to finish halfway round lap " + (lap + 1));
            }
        }

        private static void ZeroAtTheEnd()
        {
            var leader = new Car("leader", 94);
            var player = new Car("player", 100, player: true);
            var race = new Race(new[] { leader, player }, sessionSeconds: 1230);
            race.RunTo(player, 12.25);
            Check.Near(race.Value(FieldComputation.FuelRequired), 1.75 * race.FuelPerLap, 0.01,
                "fuel to finish a quarter round lap 13, the leader one lap from the flag");
            race.RunUntil(race.FlagSeconds + 10);
            var left = player.Finish.Value - player.Distance(race.Seconds);
            Check.Near(race.Value(FieldComputation.FuelRequired), left * race.FuelPerLap, 0.01,
                "fuel to finish after the leader finishes");
            race.RunUntil(player.SecondsAt(player.Finish.Value) + 10);
            Check.Near(race.Value(FieldComputation.FuelRequired), 0, 0, "fuel to finish once you finish");
        }

        private static void EmptyFirstLap()
        {
            var player = new Car("player", 100, player: true) { FirstLapSeconds = 120 };
            var race = new Race(new[] { player, new Car("rival", 101) }, totalLaps: 10) { PerLapFromStart = true };
            race.Manager.Properties[SimHubLapsLeft] = 40.0;
            race.Manager.Properties[SimHubTimeLeft] = TimeSpan.FromMinutes(70);
            race.RunTo(player, 0.5);
            Check.Empty(race.Value(FieldComputation.FuelRequired), "fuel to finish halfway round lap 1");
            Check.Empty(race.Value(FieldComputation.FuelToAdd), "fuel to add halfway round lap 1");
            Check.Empty(race.Value(FieldComputation.FuelAtFinish), "fuel at the finish halfway round lap 1");
            Check.Empty(race.Value(FieldComputation.FuelLapsRemaining), "fuel laps halfway round lap 1");
            Check.Empty(race.Raw(FieldComputation.FuelTimeRemaining), "fuel time halfway round lap 1");
        }
    }
}
