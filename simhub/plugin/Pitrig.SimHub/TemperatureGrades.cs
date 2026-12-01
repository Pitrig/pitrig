using System.Collections.Generic;
using GameReaderCommon;

namespace Pitrig.SimHub
{
    internal static class TemperatureGrades
    {
        private const double KelvinOffset = 273.15;
        private const double HeldGrade = 3;

        private static readonly double[] DryTyreBand = { 60, 90, 110 };
        private static readonly double[] WetTyreBand = { 30, 55, 80 };
        private static readonly double[] BrakeBand = { 200, 450, 750 };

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
                var band = TyreStates.AccWet(state) ? WetTyreBand : DryTyreBand;
                return Within(Celsius(TyreTemperatures.Reading(state, tyre), status), band);
            }
            return Within(Celsius(Brake(status, Brakes[computation]), status), BrakeBand);
        }

        private static double? Within(double? celsius, double[] band)
        {
            if (celsius == null) return null;
            var value = celsius.Value;
            if (value <= band[0]) return 0;
            if (value >= band[2]) return 2;
            return value <= band[1]
                ? (value - band[0]) / (band[1] - band[0])
                : 1 + (value - band[1]) / (band[2] - band[1]);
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
