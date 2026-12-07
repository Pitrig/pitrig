using System;
using System.Collections.Generic;
using GameReaderCommon;

namespace Pitrig.SimHub
{
    internal static class TemperatureGrades
    {
        private const double KelvinOffset = 273.15;
        private const double HeldGrade = 3;

        private static readonly string[] SharedBrakes = { "Brakes.TempFL", "Brakes.TempFR", "Brakes.TempRL", "Brakes.TempRR" };

        private static readonly Dictionary<FieldComputation, int> Tyres = new Dictionary<FieldComputation, int>
        {
            { FieldComputation.TyreTemperatureGradeFrontLeft, 0 },
            { FieldComputation.TyreTemperatureGradeFrontRight, 1 },
            { FieldComputation.TyreTemperatureGradeRearLeft, 2 },
            { FieldComputation.TyreTemperatureGradeRearRight, 3 }
        };

        private static readonly Dictionary<FieldComputation, int> Brakes = new Dictionary<FieldComputation, int>
        {
            { FieldComputation.BrakeTemperatureGradeFrontLeft, 0 },
            { FieldComputation.BrakeTemperatureGradeFrontRight, 1 },
            { FieldComputation.BrakeTemperatureGradeRearLeft, 2 },
            { FieldComputation.BrakeTemperatureGradeRearRight, 3 }
        };

        public static bool Covers(FieldComputation computation)
        {
            return Tyres.ContainsKey(computation) || Brakes.ContainsKey(computation);
        }

        public static double? Grade(TelemetryState state, FieldComputation computation)
        {
            var status = state.Status;
            if (status == null) return null;
            if (TyreHolds.Held(state) == true) return HeldGrade;
            if (Tyres.TryGetValue(computation, out var tyre))
            {
                var band = TyreStates.AccWet(state) ? state.Bands.WetTyre : state.Bands.DryTyre;
                return Within(Celsius(TyreTemperatures.Shown(state, tyre), status), band);
            }
            var wheel = Brakes[computation];
            var window = wheel < 2 ? state.Bands.FrontBrake : state.Bands.RearBrake;
            var brake = TeamLinq.First(state, wheel, (shared, index) => TeamLinq.Positive(shared, SharedBrakes[index]),
                (own, index) => Computed.Positive(Brake(own.Status, index)));
            return Within(Celsius(brake, status), window);
        }

        private static double? Within(double? celsius, double[] window)
        {
            if (celsius == null) return null;
            var value = celsius.Value;
            var width = window[1] - window[0];
            if (width <= 0) return value < window[0] ? 0 : value > window[1] ? 2 : 1;
            return Math.Max(0, Math.Min(2, 0.5 + (value - window[0]) / width));
        }

        private static double? Celsius(double? reading, StatusDataBase status)
        {
            if (reading == null || reading.Value <= 0) return null;
            switch (status.TemperatureUnit)
            {
                case "Fahrenheit":
                    return (reading.Value - 32) * 5 / 9;
                case "Kelvin":
                    return reading.Value - KelvinOffset;
                default:
                    return reading.Value;
            }
        }

        private static double Brake(StatusDataBase status, int wheel)
        {
            switch (wheel)
            {
                case 0:
                    return status.BrakeTemperatureFrontLeft;
                case 1:
                    return status.BrakeTemperatureFrontRight;
                case 2:
                    return status.BrakeTemperatureRearLeft;
                default:
                    return status.BrakeTemperatureRearRight;
            }
        }
    }
}
