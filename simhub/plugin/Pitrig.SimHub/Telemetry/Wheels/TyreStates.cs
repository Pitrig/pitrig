using System;
using System.Collections.Generic;

namespace Pitrig.SimHub
{
    internal static class TyreStates
    {
        private const string Acc = TelemetryCatalog.GameAcc;
        private const string Ac = TelemetryCatalog.GameAc;
        private const string AccCompound = "DataCorePlugin.GameRawData.Graphics.tyreCompound";
        private const string AccTyreSet = "DataCorePlugin.GameRawData.Graphics.currentTyreSet";
        private const string SlipRatio = "DataCorePlugin.GameRawData.Physics.SlipRatio0";
        private const string Lmu = TelemetryCatalog.GameLmu;
        private const string LmuWheel = "DataCorePlugin.GameRawData.CurrentPlayerTelemetry.mWheels0";
        private const string LmuPatchSpeed = ".mLongitudinalPatchVel";
        private const string LmuGroundSpeed = ".mLongitudinalGroundVel";
        private const double MinimumGroundSpeed = 1;
        private const double GripLimit = 0.2;
        private const double MovingKmh = 10;
        private const int Locking = 1;
        private const int Spinning = 2;

        private static readonly Dictionary<FieldComputation, int> Wheels = new Dictionary<FieldComputation, int>
        {
            { FieldComputation.TyreSlipStateFrontLeft, 1 },
            { FieldComputation.TyreSlipStateFrontRight, 2 },
            { FieldComputation.TyreSlipStateRearLeft, 3 },
            { FieldComputation.TyreSlipStateRearRight, 4 }
        };

        public static bool Covers(FieldComputation computation)
        {
            return Wheels.ContainsKey(computation);
        }

        public static double? SlipState(TelemetryState state, FieldComputation computation)
        {
            var status = state.Status;
            if (status == null) return null;
            var ratio = Ratio(state, Wheels[computation]);
            if (ratio == null) return null;
            if (status.SpeedKmh < MovingKmh) return 0;
            if (ratio < -GripLimit) return Locking;
            return ratio > GripLimit ? Spinning : 0;
        }

        private static double? Ratio(TelemetryState state, int wheel)
        {
            switch (state.GameName)
            {
                case Acc:
                case Ac:
                    return Raw(state, SlipRatio + wheel);
                case Lmu:
                    return LmuRatio(Raw(state, LmuWheel + wheel + LmuPatchSpeed), Raw(state, LmuWheel + wheel + LmuGroundSpeed));
                default:
                    return null;
            }
        }

        private static double? LmuRatio(double? patch, double? ground)
        {
            if (patch == null || ground == null) return null;
            return Math.Abs(ground.Value) < MinimumGroundSpeed ? 0 : -patch / ground;
        }

        private static double? Raw(TelemetryState state, string property)
        {
            return Computed.Number(state.Manager?.GetPropertyValue(property));
        }

        public static bool AccWet(TelemetryState state)
        {
            if (state.GameName != Acc) return false;
            var compound = state.Manager?.GetPropertyValue(AccCompound)?.ToString();
            return compound != null && compound.StartsWith("wet", StringComparison.OrdinalIgnoreCase);
        }

        public static string CompoundName(TelemetryState state)
        {
            if (state.Status == null || state.GameName != Acc) return null;
            var compound = state.Manager?.GetPropertyValue(AccCompound)?.ToString();
            if (string.IsNullOrEmpty(compound)) return null;
            return compound.StartsWith("wet", StringComparison.OrdinalIgnoreCase) ? "WET" : "DRY";
        }

        public static string Compound(TelemetryState state)
        {
            var name = CompoundName(state);
            if (name == null) return null;
            var set = Computed.Number(state.Manager.GetPropertyValue(AccTyreSet));
            return set > 0 ? name + " " + set.Value.ToString("0", FieldReader.Culture) : name;
        }
    }
}
