using System;
using System.Collections.Generic;

namespace Pitrig.SimHub
{
    internal static class TyreStates
    {
        private const string Acc = "AssettoCorsaCompetizione";
        private const string Ac = "AssettoCorsa";
        private const string AccCompound = "DataCorePlugin.GameRawData.Graphics.tyreCompound";
        private const string AccTyreSet = "DataCorePlugin.GameRawData.Graphics.currentTyreSet";
        private const string WheelSlip = "DataCorePlugin.GameRawData.Physics.WheelSlip0";
        private const double SlidingSlip = 1;
        private const double PedalPercent = 5;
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
            if (status == null || (state.GameName != Acc && state.GameName != Ac)) return null;
            var slip = Computed.Number(state.Manager?.GetPropertyValue(WheelSlip + Wheels[computation]));
            var sliding = slip > SlidingSlip;
            if (Computed.Number(status.Brake) > PedalPercent && (Positive(status.ABSActive) || sliding)) return Locking;
            if (Computed.Number(status.Throttle) > PedalPercent && (Positive(status.TCActive) || sliding)) return Spinning;
            return 0;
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

        private static bool Positive(object value)
        {
            return Computed.Number(value) > 0;
        }
    }
}
