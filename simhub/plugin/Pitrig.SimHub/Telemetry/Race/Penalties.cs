using System;
using System.Collections.Generic;
using System.Globalization;

namespace Pitrig.SimHub
{
    internal sealed class Penalties
    {
        private const string Acc = TelemetryCatalog.GameAcc;
        private const string Ac = TelemetryCatalog.GameAc;
        private const string Iracing = TelemetryCatalog.GameIracing;
        private const string Lmu = TelemetryCatalog.GameLmu;
        private const string Shared = "Session.Penalty";
        private const string AcFlags = "DataCorePlugin.GameRawData.Graphics.Flags";
        private const string IracingFlags = "DataCorePlugin.GameRawData.Telemetry.SessionFlags";
        private const string LmuCount = "DataCorePlugin.GameRawData.CurrentPlayer.mNumPenalties";
        private const int AcPenaltyFlag = 6;
        private const int IracingBlackBit = 16;
        private const int IracingDisqualifyBit = 17;
        private const int BlackFlag = 1;
        private const int Disqualified = 2;
        private const double RearmMs = 500;

        private static readonly Dictionary<int, string> AccTypes = new Dictionary<int, string>
        {
            { 1, "Drive-through" }, { 2, "Stop and go 10 s" }, { 3, "Stop and go 20 s" }, { 4, "Stop and go 30 s" },
            { 5, "Disqualified" }, { 6, "Best lap removed" }, { 7, "Drive-through" }, { 8, "Stop and go 10 s" },
            { 9, "Stop and go 20 s" }, { 10, "Stop and go 30 s" }, { 11, "Disqualified" }, { 12, "Best lap removed" },
            { 13, "Disqualified" }, { 14, "Post-race time" }, { 15, "Disqualified" }, { 16, "Disqualified" },
            { 17, "Disqualified" }, { 18, "Disqualified" }, { 19, "Drive-through" }, { 20, "Disqualified" },
            { 21, "Disqualified" }
        };

        private string game;
        private int? code;
        private double rearmUntil;

        public void Update(TelemetryState state)
        {
            var previous = game == state.GameName ? code : null;
            game = state.GameName;
            code = Code(state);
            if (previous > 0 && code > 0 && Renewed(previous.Value, code.Value)) rearmUntil = state.Now + RearmMs;
        }

        public bool? Active(TelemetryState state)
        {
            if (state.Status == null || code == null) return null;
            return code > 0 && state.Now >= rearmUntil;
        }

        public string Type(TelemetryState state)
        {
            if (state.Status == null || !(code > 0)) return null;
            switch (state.GameName)
            {
                case Acc:
                    return AccTypes.TryGetValue(code.Value, out var type) ? type : null;
                case Lmu:
                    return string.Format(CultureInfo.InvariantCulture, "{0} to serve", code.Value);
                case Iracing:
                    return code == Disqualified ? "Disqualified" : "Black flag";
                default:
                    return "Penalty";
            }
        }

        private bool Renewed(int before, int after)
        {
            return game == Acc ? after != before : after > before;
        }

        private static int? Code(TelemetryState state)
        {
            switch (state.GameName)
            {
                case Acc:
                    return Reported(state, (own, name) => Computed.Number(FlagBits.AccGraphic(own, "Penalty")));
                case Lmu:
                    return Reported(state, (own, name) => Computed.Number(own.Manager.GetPropertyValue(LmuCount)));
                case Ac:
                    return Whole(state.Manager.GetPropertyValue(AcFlags)) is int flag ? flag == AcPenaltyFlag ? 1 : 0 : (int?)null;
                case Iracing:
                    if (!(Computed.Number(state.Manager.GetPropertyValue(IracingFlags)) is double raw)) return null;
                    var flags = (long)raw;
                    return Bit(flags, IracingDisqualifyBit) ? Disqualified : Bit(flags, IracingBlackBit) ? BlackFlag : 0;
                default:
                    return null;
            }
        }

        private static int? Reported(TelemetryState state, Func<TelemetryState, string, double?> own)
        {
            return TeamLinq.First(state, Shared, (shared, name) => TeamLinq.Number(shared, name), own) is double number
                ? (int)number
                : (int?)null;
        }

        private static int? Whole(object value)
        {
            return Computed.Number(value) is double number ? (int)number : (int?)null;
        }

        private static bool Bit(long flags, int bit)
        {
            return ((flags >> bit) & 1) == 1;
        }
    }
}
