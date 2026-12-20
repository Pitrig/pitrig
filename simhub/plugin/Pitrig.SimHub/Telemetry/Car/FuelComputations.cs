using System;
using GameReaderCommon;

namespace Pitrig.SimHub
{
    internal static class FuelComputations
    {
        private const string PerLapProperty = "DataCorePlugin.Computed.Fuel_LitersPerLap";
        private const string LapsRemainingProperty = "DataCorePlugin.Computed.Fuel_RemainingLaps";
        private const string TimeRemainingProperty = "DataCorePlugin.Computed.Fuel_RemainingTime";
        private const string UnitProperty = "DataCorePlugin.GameData.NewData.FuelUnit";
        private const string Gallons = "Gallons";
        private const double SmallestLitres = 0.1;
        private const double SmallestGallons = 0.03;
        private const string SharedAverage = "Fuel.Average5";
        private const string SharedPerLap = "Fuel.PerLap";
        private const string SharedAverageHeld = "Held.FuelAverage5";
        private const string SharedPerLapHeld = "Held.FuelPerLap";

        public static double? Required(TelemetryState state)
        {
            var perLap = PerLap(state, out _);
            if (perLap == null) return null;
            return state.Finish.Finished ? 0 : (state.Target.FuelLaps + state.FuelMarginLaps) * perLap;
        }

        public static double? ToAdd(TelemetryState state)
        {
            var required = Required(state);
            if (required == null) return null;
            if (state.Finish.Finished) return 0;
            var fuel = state.Status.Fuel;
            var refuel = Math.Max(required.Value + state.FuelMargin - fuel, 0);
            var capacity = Capacity(state);
            return capacity > 0 ? Math.Min(refuel, Math.Max(capacity - fuel, 0)) : refuel;
        }

        public static double? AtFinish(TelemetryState state)
        {
            var used = state.Target.FuelLaps * PerLap(state, out _);
            return used == null ? null : (double?)Math.Max(state.Status.Fuel - used.Value, 0);
        }

        public static bool? PitNow(TelemetryState state)
        {
            var status = state.Status;
            var perLap = PerLap(state, out _);
            if (status == null || perLap == null) return null;
            if (state.Finish.Finished || status.IsInPitLane > 0 || status.IsInPit > 0 || status.CompletedLaps < 1) return false;
            var usable = status.Fuel - state.FuelMargin;
            if (usable >= Required(state)) return false;
            var lapToGo = 1 - state.Progress.Position;
            return usable / perLap.Value - lapToGo < 1 + state.FuelMarginLaps;
        }

        public static bool? AverageHeld(TelemetryState state)
        {
            if (state.Status == null || PerLap(state, out var shared) == null || !shared) return null;
            return TeamLinq.Flag(state, TeamLinq.Positive(state, SharedAverage) != null ? SharedAverageHeld : SharedPerLapHeld);
        }

        public static object LapsRemaining(TelemetryState state)
        {
            var perLap = PerLap(state, out _);
            if (perLap == null) return FirstRaceLap(state) ? null : state.Manager.GetPropertyValue(LapsRemainingProperty);
            if (TooSmall(state, perLap.Value)) return null;
            return state.Status.Fuel / perLap.Value;
        }

        public static object TimeRemaining(TelemetryState state)
        {
            var perLap = PerLap(state, out _);
            if (perLap == null) return FirstRaceLap(state) ? null : state.Manager.GetPropertyValue(TimeRemainingProperty);
            if (TooSmall(state, perLap.Value)) return null;
            var seconds = state.Status.Fuel / perLap.Value * LapSeconds(state);
            return seconds == null ? null : (object)TimeSpan.FromSeconds(seconds.Value);
        }

        private static double? PerLap(TelemetryState state, out bool shared)
        {
            shared = false;
            if (state.Status == null || FirstRaceLap(state)) return null;
            return TeamLinq.First(state,
                current => TeamLinq.Positive(current, SharedAverage) ?? TeamLinq.Positive(current, SharedPerLap),
                current => Computed.Number(current.Manager.GetPropertyValue(PerLapProperty)) is double own && own > 0
                    ? own
                    : (double?)null,
                out shared);
        }

        private static bool FirstRaceLap(TelemetryState state)
        {
            return state.Progress.Count == 0 && SessionComputations.Kind(state) == SessionComputations.Race;
        }

        private static bool TooSmall(TelemetryState state, double perLap)
        {
            var unit = state.Manager.GetPropertyValue(UnitProperty) as string;
            return perLap < (string.Equals(unit, Gallons, StringComparison.OrdinalIgnoreCase) ? SmallestGallons : SmallestLitres);
        }

        private static double? LapSeconds(TelemetryState state)
        {
            return state.Laps.CleanLapSeconds ?? Computed.Seconds(state.Status.BestLapTime);
        }

        private static double Capacity(TelemetryState state)
        {
            StatusDataBase status = state.Status;
            return state.GameName == TelemetryCatalog.GameIracing ? status.CarSettings_MaxFUEL : status.MaxFuel;
        }
    }
}
