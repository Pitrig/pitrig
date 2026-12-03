using System;

namespace Pitrig.SimHub
{
    internal static class FlagBits
    {
        private const string Iracing = "IRacing";
        private const string Acc = "AssettoCorsaCompetizione";
        private const string Lmu = "LMU";
        private const string LmuSectorFlag = "DataCorePlugin.GameRawData.Data.mSectorFlag0";
        private const int LmuSectorYellow = 1;
        private const string NewData = "DataCorePlugin.GameData.NewData.";
        private const string AccGraphics = "DataCorePlugin.GameRawData.Graphics.";
        private const string AccRed = "GlobalRed";
        private const string AccWhite = "GlobalWhite";
        private const string AccFlag = "Flag";
        private const string AccSectorYellow = "GlobalYellow";
        private const int AccWhiteFlag = 4;
        private const string IracingFlags = "DataCorePlugin.GameRawData.Telemetry.SessionFlags";
        private const string FlagName = NewData + "Flag_Name";
        private const int IracingRedBit = 4;
        private const int IracingDebrisBit = 6;
        private const int SectorYellow = 9;
        private const int Debris = 12;
        private const int SlowCar = 13;
        private const int FinalLap = 14;
        private const int DoubleYellow = 15;
        private const int AnySectorYellow = 16;
        private const int Yellow = 1;

        private static readonly string[] Flags =
        {
            "Flag_Green", "Flag_Yellow", "Flag_Blue", "Flag_White", null, "Flag_Black", "Flag_Checkered", null, "Flag_Orange"
        };

        private const int Red = 4;

        public static double? Value(TelemetryState state)
        {
            if (state.Status == null) return null;
            var bits = 0;
            for (var index = 0; index < Flags.Length; index += 1)
            {
                var set = index == Red ? RedFlag(state) : Flags[index] != null && Shown(state, Flags[index]);
                if (set) bits |= 1 << index;
            }
            return bits | GameBits(state, bits);
        }

        public static double? Primary(TelemetryState state)
        {
            if (state.Status == null) return null;
            var name = state.Manager.GetPropertyValue(FlagName)?.ToString()?.Trim();
            if (string.IsNullOrEmpty(name)) return 0;
            return TelemetryCatalog.FlagCodes.TryGetValue(name, out var code) ? code : (double?)null;
        }

        private static int GameBits(TelemetryState state, int bits)
        {
            switch (state.GameName)
            {
                case Acc:
                    var extra = SectorBits(state, sector => Truthy(AccGraphic(state, AccSectorYellow + sector)));
                    if (TeamLinq.Switch(state, "Flag.WhiteGlobal") ?? Truthy(AccGraphic(state, AccWhite))) extra |= 1 << FinalLap;
                    else if (TeamLinq.Switch(state, "Flag.WhiteACC") ?? Code(AccGraphic(state, AccFlag)) == AccWhiteFlag) extra |= 1 << SlowCar;
                    if ((bits & (1 << Yellow)) != 0) extra |= 1 << DoubleYellow;
                    return extra;
                case Iracing:
                    var debris = TeamLinq.Switch(state, "Flag.Debris") ??
                                 ((Computed.Integer(state.Manager.GetPropertyValue(IracingFlags)) >> IracingDebrisBit) & 1) == 1;
                    return debris ? 1 << Debris : 0;
                case Lmu:
                    return SectorBits(state, sector =>
                        Computed.Number(state.Manager.GetPropertyValue(LmuSectorFlag + sector)) == LmuSectorYellow);
                default:
                    return SectorBits(state, sector => false);
            }
        }

        private static bool Shown(TelemetryState state, string flag)
        {
            return TeamLinq.Switch(state, flag.Replace('_', '.')) ?? Truthy(state.Manager.GetPropertyValue(NewData + flag));
        }

        private static int SectorBits(TelemetryState state, Func<int, bool> yellow)
        {
            var bits = 0;
            for (var sector = 1; sector <= 3; sector += 1)
            {
                if (TeamLinq.Switch(state, "Flag.Yellow" + sector) ?? yellow(sector)) bits |= 1 << (SectorYellow + sector - 1);
            }
            return bits == 0 ? 0 : bits | 1 << AnySectorYellow;
        }

        public static object AccGraphic(TelemetryState state, string pascalName)
        {
            return state.Manager.GetPropertyValue(AccGraphics + pascalName) ??
                   state.Manager.GetPropertyValue(AccGraphics + char.ToLowerInvariant(pascalName[0]) + pascalName.Substring(1));
        }

        private static int Code(object value)
        {
            return value is Enum ? Convert.ToInt32(value) : Computed.Integer(value);
        }

        private static bool RedFlag(TelemetryState state)
        {
            switch (state.GameName)
            {
                case Acc:
                    return Truthy(AccGraphic(state, AccRed));
                case Iracing:
                    return ((Computed.Integer(state.Manager.GetPropertyValue(IracingFlags)) >> IracingRedBit) & 1) == 1;
                default:
                    return false;
            }
        }

        private static bool Truthy(object value)
        {
            if (value is bool flag) return flag;
            var number = Computed.Number(value);
            return number.HasValue && Math.Abs(number.Value) > 0;
        }
    }
}
