using System.Collections.Generic;
using GameReaderCommon;

namespace Pitrig.SimHub
{
    internal static class TyreTemperatures
    {
        private const string Lmu = "LMU";
        private const string LmuWheel = "DataCorePlugin.GameRawData.CurrentPlayerTelemetry.mWheels0";
        private const string LmuLayer = ".mTireInnerLayerTemperature";
        private const double KelvinOffset = 273.15;

        private static readonly string[] SharedTemperatures = { "Tyres.TempFL", "Tyres.TempFR", "Tyres.TempRL", "Tyres.TempRR" };

        private static readonly Dictionary<FieldComputation, int> Wheels = new Dictionary<FieldComputation, int>
        {
            { FieldComputation.TyreTemperatureFrontLeft, 0 },
            { FieldComputation.TyreTemperatureFrontRight, 1 },
            { FieldComputation.TyreTemperatureRearLeft, 2 },
            { FieldComputation.TyreTemperatureRearRight, 3 }
        };

        private static readonly Dictionary<FieldComputation, int> WorkingWheels = new Dictionary<FieldComputation, int>
        {
            { FieldComputation.TyreTemperatureWorkingFrontLeft, 0 },
            { FieldComputation.TyreTemperatureWorkingFrontRight, 1 },
            { FieldComputation.TyreTemperatureWorkingRearLeft, 2 },
            { FieldComputation.TyreTemperatureWorkingRearRight, 3 }
        };

        public static bool Covers(FieldComputation computation)
        {
            return Wheels.ContainsKey(computation) || WorkingWheels.ContainsKey(computation);
        }

        public static double? Live(TelemetryState state, FieldComputation computation)
        {
            if (state.Status == null) return null;
            return WorkingWheels.TryGetValue(computation, out var wheel)
                ? Working(state, wheel)
                : Reading(state, Wheels[computation]);
        }

        private static double? Working(TelemetryState state, int wheel)
        {
            var middle = Middle(state.Status, wheel);
            if (middle > 0) return middle;
            var whole = Shown(state, wheel);
            return whole > 0 ? whole : null;
        }

        public static double? Shown(TelemetryState state, int wheel)
        {
            return TeamLinq.First(state, wheel, (shared, index) => TeamLinq.Positive(shared, SharedTemperatures[index]),
                (own, index) => Computed.Positive(Reading(own, index)));
        }

        public static double? Reading(TelemetryState state, int wheel)
        {
            if (state.GameName != Lmu) return Generic(state.Status, wheel);
            var left = Layer(state, wheel, "01");
            var centre = Layer(state, wheel, "02");
            var right = Layer(state, wheel, "03");
            return left > 0 && centre > 0 && right > 0 ? (left + centre + right) / 3 : 0;
        }

        private static double? Layer(TelemetryState state, int wheel, string point)
        {
            var kelvin = Raw(state, LmuWheel + (wheel + 1) + LmuLayer + point);
            return kelvin > 0 ? Local(kelvin.Value, state.Status) : (double?)null;
        }

        private static double Local(double kelvin, StatusDataBase status)
        {
            switch (status.TemperatureUnit)
            {
                case "Celcius":
                case "Celsius":
                    return kelvin - KelvinOffset;
                case "Fahrenheit":
                    return (kelvin - KelvinOffset) * 9 / 5 + 32;
                default:
                    return kelvin;
            }
        }

        private static double Generic(StatusDataBase status, int wheel)
        {
            switch (wheel)
            {
                case 0:
                    return status.TyreTemperatureFrontLeft;
                case 1:
                    return status.TyreTemperatureFrontRight;
                case 2:
                    return status.TyreTemperatureRearLeft;
                default:
                    return status.TyreTemperatureRearRight;
            }
        }

        private static double Middle(StatusDataBase status, int wheel)
        {
            switch (wheel)
            {
                case 0:
                    return status.TyreTemperatureFrontLeftMiddle;
                case 1:
                    return status.TyreTemperatureFrontRightMiddle;
                case 2:
                    return status.TyreTemperatureRearLeftMiddle;
                default:
                    return status.TyreTemperatureRearRightMiddle;
            }
        }

        private static double? Raw(TelemetryState state, string property)
        {
            return Computed.Number(state.Manager.GetPropertyValue(property));
        }
    }
}
