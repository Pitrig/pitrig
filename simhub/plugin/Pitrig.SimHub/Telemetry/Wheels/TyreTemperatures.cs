using System.Collections.Generic;
using GameReaderCommon;

namespace Pitrig.SimHub
{
    internal static class TyreTemperatures
    {
        private const string Lmu = TelemetryCatalog.GameLmu;
        private const string Acc = TelemetryCatalog.GameAcc;
        private const string Ac = TelemetryCatalog.GameAc;
        private const string AcEvo = TelemetryCatalog.GameAcevo;
        private const string LmuWheel = "DataCorePlugin.GameRawData.CurrentPlayerTelemetry.mWheels0";
        private const string LmuLayer = ".mTireInnerLayerTemperature";
        private const string LmuSurface = ".mTemperature";
        private const string LmuCarcass = ".mTireCarcassTemperature";
        private const string AcCore = "DataCorePlugin.GameRawData.Physics.TyreCoreTemperature0";
        private const string AcTread = "DataCorePlugin.GameRawData.Physics.TyreTemp";
        private const string EvoTyre = "DataCorePlugin.GameRawData.Graphics.tyre_";
        private const double KelvinOffset = 273.15;

        private static readonly string[] SharedTemperatures = { "Tyres.TempFL", "Tyres.TempFR", "Tyres.TempRL", "Tyres.TempRR" };
        private static readonly string[] EvoCorners = { "lf", "rf", "lr", "rr" };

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

        private static readonly Dictionary<FieldComputation, int> SurfaceWheels = new Dictionary<FieldComputation, int>
        {
            { FieldComputation.TyreTemperatureSurfaceFrontLeft, 0 },
            { FieldComputation.TyreTemperatureSurfaceFrontRight, 1 },
            { FieldComputation.TyreTemperatureSurfaceRearLeft, 2 },
            { FieldComputation.TyreTemperatureSurfaceRearRight, 3 }
        };

        private static readonly Dictionary<FieldComputation, int> CarcassWheels = new Dictionary<FieldComputation, int>
        {
            { FieldComputation.TyreCarcassTemperatureFrontLeft, 0 },
            { FieldComputation.TyreCarcassTemperatureFrontRight, 1 },
            { FieldComputation.TyreCarcassTemperatureRearLeft, 2 },
            { FieldComputation.TyreCarcassTemperatureRearRight, 3 }
        };

        public static bool Covers(FieldComputation computation)
        {
            return Wheels.ContainsKey(computation) || WorkingWheels.ContainsKey(computation) ||
                SurfaceWheels.ContainsKey(computation) || CarcassWheels.ContainsKey(computation);
        }

        public static double? Live(TelemetryState state, FieldComputation computation)
        {
            if (state.Status == null) return null;
            if (SurfaceWheels.TryGetValue(computation, out var surface)) return Surface(state, surface);
            if (CarcassWheels.TryGetValue(computation, out var carcass)) return Carcass(state, carcass);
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
            return Mean(state, wheel, LmuLayer);
        }

        private static double? Surface(TelemetryState state, int wheel)
        {
            switch (state.GameName)
            {
                case Lmu:
                    return Mean(state, wheel, LmuSurface);
                case Ac:
                    var index = "0" + (wheel + 1);
                    return Tread(state, AcTread + "I" + index, AcTread + "M" + index, AcTread + "O" + index);
                case AcEvo:
                    var tyre = EvoTyre + EvoCorners[wheel] + ".tyre_temperature_";
                    return Tread(state, tyre + "left", tyre + "center", tyre + "right");
                default:
                    return null;
            }
        }

        private static double? Carcass(TelemetryState state, int wheel)
        {
            switch (state.GameName)
            {
                case Lmu:
                    var kelvin = Raw(state, LmuWheel + (wheel + 1) + LmuCarcass);
                    return kelvin > 0 ? kelvin - KelvinOffset : null;
                case Acc:
                case Ac:
                    return Raw(state, AcCore + (wheel + 1));
                default:
                    return null;
            }
        }

        private static double? Tread(TelemetryState state, string left, string centre, string right)
        {
            var celsius = Average(Raw(state, left), Raw(state, centre), Raw(state, right));
            return celsius > 0 ? Local(celsius.Value + KelvinOffset, state.Status) : celsius;
        }

        private static double? Mean(TelemetryState state, int wheel, string member)
        {
            return Average(Layer(state, wheel, member, "01"), Layer(state, wheel, member, "02"),
                Layer(state, wheel, member, "03"));
        }

        private static double? Average(double? left, double? centre, double? right)
        {
            return left > 0 && centre > 0 && right > 0 ? (left + centre + right) / 3 : 0;
        }

        private static double? Layer(TelemetryState state, int wheel, string member, string point)
        {
            var kelvin = Raw(state, LmuWheel + (wheel + 1) + member + point);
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
