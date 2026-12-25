using System;

namespace Pitrig.SimHub
{
    internal static class FlagBits
    {
        private const string Iracing = TelemetryCatalog.GameIracing;
        private const string Acc = TelemetryCatalog.GameAcc;
        private const string Lmu = TelemetryCatalog.GameLmu;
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
        private const int AnySectorYellow = 16;

        private static readonly string[] Flags =
        {
            "Flag_Green", "Flag_Yellow", "Flag_Blue", "Flag_White", null, "Flag_Black", "Flag_Checkered", null, "Flag_Orange"
        };

        private const int Yellow = 1;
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
            return bits | GameBits(state);
        }

        public static double? Primary(TelemetryState state)
        {
            if (state.Status == null) return null;
            var name = state.Manager.GetPropertyValue(FlagName)?.ToString()?.Trim();
            if (string.IsNullOrEmpty(name)) return 0;
            return TelemetryCatalog.FlagCodes.TryGetValue(name, out var code) ? code : (double?)null;
        }

        private static int GameBits(TelemetryState state)
        {
            switch (state.GameName)
            {
                case Acc:
                    var extra = SectorBits(state, (own, sector) => Switch(AccGraphic(own, AccSectorYellow + sector)));
                    if (Either(state, "Flag.WhiteGlobal", (own, name) => Switch(AccGraphic(own, AccWhite)))) extra |= 1 << FinalLap;
                    else if (Either(state, "Flag.WhiteACC", (own, name) => AccWhiteShown(own))) extra |= 1 << SlowCar;
                    return extra;
                case Iracing:
                    return Either(state, "Flag.Debris", (own, name) => IracingDebris(own)) ? 1 << Debris : 0;
                case Lmu:
                    var sectors = SectorBits(state, (own, sector) =>
                        Computed.Number(own.Manager.GetPropertyValue(LmuSectorFlag + sector)) is double flag
                            ? flag == LmuSectorYellow
                            : (bool?)null);
                    return sectors == 0 ? 0 : sectors | 1 << Yellow;
                default:
                    return SectorBits(state, (own, sector) => null);
            }
        }

        private static bool Shown(TelemetryState state, string flag)
        {
            return TeamLinq.First(state, flag, (shared, name) => TeamLinq.Switch(shared, name.Replace('_', '.')),
                (own, name) => Switch(own.Manager.GetPropertyValue(NewData + name))) == true;
        }

        private static bool Either(TelemetryState state, string shared, Func<TelemetryState, string, bool?> own)
        {
            return TeamLinq.First(state, shared, (current, name) => TeamLinq.Switch(current, name), own) == true;
        }

        private static int SectorBits(TelemetryState state, Func<TelemetryState, int, bool?> yellow)
        {
            var bits = 0;
            for (var sector = 1; sector <= 3; sector += 1)
            {
                var shown = TeamLinq.First(state, sector, (shared, index) => TeamLinq.Switch(shared, "Flag.Yellow" + index), yellow);
                if (shown == true) bits |= 1 << (SectorYellow + sector - 1);
            }
            return bits == 0 ? 0 : bits | 1 << AnySectorYellow;
        }

        private static bool? AccWhiteShown(TelemetryState state)
        {
            var flag = AccGraphic(state, AccFlag);
            return flag == null ? (bool?)null : Code(flag) == AccWhiteFlag;
        }

        private static bool? IracingDebris(TelemetryState state)
        {
            var flags = state.Manager.GetPropertyValue(IracingFlags);
            return flags == null ? (bool?)null : ((Computed.Integer(flags) >> IracingDebrisBit) & 1) == 1;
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

        private static bool? Switch(object value)
        {
            return value == null ? (bool?)null : Truthy(value);
        }

        private static bool Truthy(object value)
        {
            if (value is bool flag) return flag;
            var number = Computed.Number(value);
            return number.HasValue && Math.Abs(number.Value) > 0;
        }
    }
}
