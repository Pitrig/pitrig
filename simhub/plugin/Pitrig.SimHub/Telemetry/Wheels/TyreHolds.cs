using System.Collections.Generic;
using System.Linq;

namespace Pitrig.SimHub
{
    internal static class TyreHolds
    {
        private const string Acc = "AssettoCorsaCompetizione";
        private const string TeamLinqHeld = "Held.Tyres";
        private const string TeamLinqCompound = "Tyres.Compound";
        private const int HeldState = 3;

        private static readonly string[] Front = { "FL", "FR" };
        private static readonly string[] Rear = { "RL", "RR" };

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
                    return Compound(state, Front);
                case FieldComputation.TyreRearCompound:
                    return Compound(state, Rear);
                default:
                    return PressureState(state, Pressures[computation]);
            }
        }

        public static bool? Held(TelemetryState state)
        {
            if (state.Status == null) return null;
            return TeamLinq.Flag(state, TeamLinqHeld);
        }

        private static double? PressureState(TelemetryState state, FieldComputation slip)
        {
            var held = Held(state);
            if (held == null) return null;
            var own = TyreStates.SlipState(state, slip);
            if (held.Value && (state.TeamLinqFirst || own == null)) return HeldState;
            return own ?? 0;
        }

        private static string Compound(TelemetryState state, string[] wheels)
        {
            if (state.Status == null) return null;
            if (state.GameName == Acc) return TyreStates.CompoundName(state);
            return TeamLinq.FirstText(state, wheels, (shared, pair) => SharedCompound(shared, pair),
                (own, pair) => TyreStates.CompoundName(own));
        }

        private static string SharedCompound(TelemetryState state, string[] wheels)
        {
            var names = wheels.Select(wheel => TeamLinq.Text(state, TeamLinqCompound + wheel)?.ToUpperInvariant())
                .Where(name => !string.IsNullOrEmpty(name)).Distinct().ToArray();
            return names.Length == 0 ? null : string.Join("/", names);
        }
    }
}
