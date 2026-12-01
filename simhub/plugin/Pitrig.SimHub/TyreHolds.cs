using System.Collections.Generic;
using System.Linq;

namespace Pitrig.SimHub
{
    internal static class TyreHolds
    {
        private const string TeamLinqHeld = "LovelyPlugin.TeamLINQ.Held.Tyres";
        private const string TeamLinqCompound = "LovelyPlugin.TeamLINQ.Tyres.Compound";
        private const int HeldState = 3;

        private static readonly Dictionary<FieldComputation, FieldComputation> Pressures =
            new Dictionary<FieldComputation, FieldComputation>
            {
                { FieldComputation.TyrePressureStateFrontLeft, FieldComputation.TyreSlipStateFrontLeft },
                { FieldComputation.TyrePressureStateFrontRight, FieldComputation.TyreSlipStateFrontRight },
                { FieldComputation.TyrePressureStateRearLeft, FieldComputation.TyreSlipStateRearLeft },
                { FieldComputation.TyrePressureStateRearRight, FieldComputation.TyreSlipStateRearRight }
            };

        public static bool Covers(FieldComputation computation)
        {
            return Pressures.ContainsKey(computation) || computation == FieldComputation.TyresHeld ||
                   computation == FieldComputation.TyreFrontCompound ||
                   computation == FieldComputation.TyreRearCompound;
        }

        public static object Evaluate(TelemetryState state, FieldComputation computation)
        {
            switch (computation)
            {
                case FieldComputation.TyresHeld:
                    return Held(state);
                case FieldComputation.TyreFrontCompound:
                    return Compound(state, "FL", "FR");
                case FieldComputation.TyreRearCompound:
                    return Compound(state, "RL", "RR");
                default:
                    return PressureState(state, Pressures[computation]);
            }
        }

        public static bool? Held(TelemetryState state)
        {
            if (state.Status == null) return null;
            if (!state.UseTeamLinq) return false;
            var raw = state.Manager.GetPropertyValue(TeamLinqHeld);
            return raw is bool held ? held : Computed.Number(raw) > 0;
        }

        private static double? PressureState(TelemetryState state, FieldComputation slip)
        {
            var held = Held(state);
            if (held == null) return null;
            if (held.Value) return HeldState;
            return TyreStates.SlipState(state, slip) ?? 0;
        }

        private static string Compound(TelemetryState state, string left, string right)
        {
            var reported = TyreStates.CompoundName(state);
            if (reported != null) return reported;
            if (state.Status == null || !state.UseTeamLinq) return null;
            var names = new[] { CompoundOf(state, left), CompoundOf(state, right) }
                .Where(name => !string.IsNullOrEmpty(name)).Distinct().ToArray();
            return names.Length == 0 ? null : string.Join("/", names);
        }

        private static string CompoundOf(TelemetryState state, string wheel)
        {
            return state.Manager.GetPropertyValue(TeamLinqCompound + wheel)?.ToString().Trim().ToUpperInvariant();
        }
    }
}
