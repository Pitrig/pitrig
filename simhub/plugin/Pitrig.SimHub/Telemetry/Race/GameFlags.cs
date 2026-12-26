using System;
using System.Collections.Generic;

namespace Pitrig.SimHub
{
    internal static class GameFlags
    {
        private const string Raw = "DataCorePlugin.GameRawData.";
        private const int AccWhiteFlag = 4;
        private const int LmuSectorYellow = 1;
        private const int LmuFullCoursePhase = 6;
        private const int LmuLastYellowLap = 5;
        private const int LmuDisqualified = 3;
        private const int Ams2LastYellowLap = 6;
        private const int Ams2Disqualified = 4;

        private static readonly RaceFlags[] SectorYellows =
        {
            RaceFlags.Sector1Yellow, RaceFlags.Sector2Yellow, RaceFlags.Sector3Yellow
        };

        private static readonly Dictionary<int, RaceFlags> IracingBits = new Dictionary<int, RaceFlags>
        {
            { IracingFlags.Red, RaceFlags.Red }, { IracingFlags.OneToGreen, RaceFlags.OneToGreen },
            { IracingFlags.Caution, RaceFlags.FullCourseYellow }, { IracingFlags.CautionWaving, RaceFlags.FullCourseYellow },
            { IracingFlags.Disqualified, RaceFlags.Disqualified }, { IracingFlags.Furled, RaceFlags.FurledBlack }
        };

        private static readonly Dictionary<int, RaceFlags> AcEvoCodes = new Dictionary<int, RaceFlags>
        {
            { 3, RaceFlags.Red }, { 7, RaceFlags.BlackWhite }, { 10, RaceFlags.Debris }
        };

        private static readonly Dictionary<int, RaceFlags> Ams2Codes = new Dictionary<int, RaceFlags>
        {
            { 3, RaceFlags.SlowCar }, { 4, RaceFlags.FinalLap }, { 5, RaceFlags.Red }, { 7, RaceFlags.DoubleYellow },
            { 8, RaceFlags.BlackWhite }
        };

        public static RaceFlags Shown(TelemetryState state)
        {
            switch (state.GameName)
            {
                case TelemetryCatalog.GameIracing:
                    return Iracing(state);
                case TelemetryCatalog.GameAcc:
                    return Acc(state);
                case TelemetryCatalog.GameLmu:
                    return Lmu(state);
                case TelemetryCatalog.GameAms2:
                    return Sectors(state, (own, sector) => null) | Ams2(state);
                case TelemetryCatalog.GameAcevo:
                    return Sectors(state, (own, sector) => null) | Coded(state, "Graphics.flag", AcEvoCodes) |
                           Coded(state, "Graphics.global_flag", AcEvoCodes);
                case TelemetryCatalog.GameRrre:
                    return Sectors(state, (own, sector) => null) |
                           When(Number(state, "Flags.BlackAndWhite") > 0, RaceFlags.BlackWhite);
                default:
                    return Sectors(state, (own, sector) => null);
            }
        }

        private static RaceFlags Iracing(TelemetryState state)
        {
            var bits = IracingFlags.Read(state);
            var flags = When(Either(state, "Flag.Debris", (own, name) => IracingFlags.Shown(own, IracingFlags.Debris)),
                RaceFlags.Debris);
            foreach (var bit in IracingBits)
            {
                flags |= When(IracingFlags.Has(bits, bit.Key), bit.Value);
            }
            return flags;
        }

        private static RaceFlags Acc(TelemetryState state)
        {
            var finalLap = Either(state, "Flag.WhiteGlobal", (own, name) => Computed.Switch(AccGraphics.Read(own, "GlobalWhite")));
            return Sectors(state, (own, sector) => Computed.Switch(AccGraphics.Read(own, "GlobalYellow" + sector))) |
                   When(Computed.Switch(AccGraphics.Read(state, "GlobalRed")) == true, RaceFlags.Red) |
                   When(state.Penalties.Disqualified(state), RaceFlags.Disqualified) |
                   When(finalLap, RaceFlags.FinalLap) |
                   When(!finalLap && Either(state, "Flag.WhiteACC", (own, name) => AccWhiteShown(own)), RaceFlags.SlowCar);
        }

        private static RaceFlags Lmu(TelemetryState state)
        {
            var sectors = Sectors(state, (own, sector) =>
                Number(own, "Data.mSectorFlag0" + sector) is double flag ? flag == LmuSectorYellow : (bool?)null);
            return sectors |
                   When(sectors != RaceFlags.None, RaceFlags.Yellow) |
                   When(Number(state, "Data.mGamePhase") == LmuFullCoursePhase, RaceFlags.FullCourseYellow) |
                   When(Number(state, "Data.mYellowFlagState") == LmuLastYellowLap, RaceFlags.OneToGreen) |
                   When(Number(state, "CurrentPlayer.mFinishStatus") == LmuDisqualified, RaceFlags.Disqualified);
        }

        private static RaceFlags Ams2(TelemetryState state)
        {
            var yellow = Number(state, "mYellowFlagState");
            return Coded(state, "mHighestFlagColour", Ams2Codes) |
                   When(yellow > 0, RaceFlags.FullCourseYellow) |
                   When(yellow == Ams2LastYellowLap, RaceFlags.OneToGreen) |
                   When(Number(state, "mRaceState") == Ams2Disqualified, RaceFlags.Disqualified);
        }

        private static RaceFlags Sectors(TelemetryState state, Func<TelemetryState, int, bool?> yellow)
        {
            var flags = RaceFlags.None;
            for (var sector = 1; sector <= SectorYellows.Length; sector += 1)
            {
                var shown = TeamLinq.First(state, sector, (shared, index) => TeamLinq.Switch(shared, "Flag.Yellow" + index), yellow);
                flags |= When(shown == true, SectorYellows[sector - 1]);
            }
            return flags | When(flags != RaceFlags.None, RaceFlags.AnySectorYellow);
        }

        private static RaceFlags Coded(TelemetryState state, string property, Dictionary<int, RaceFlags> codes)
        {
            return Number(state, property) is double code && codes.TryGetValue((int)code, out var flag) ? flag : RaceFlags.None;
        }

        private static bool? AccWhiteShown(TelemetryState state)
        {
            var flag = AccGraphics.Read(state, "Flag");
            return flag == null ? (bool?)null : Computed.Number(flag) == AccWhiteFlag;
        }

        private static bool Either(TelemetryState state, string shared, Func<TelemetryState, string, bool?> own)
        {
            return TeamLinq.First(state, shared, (current, name) => TeamLinq.Switch(current, name), own) == true;
        }

        private static RaceFlags When(bool shown, RaceFlags flag)
        {
            return shown ? flag : RaceFlags.None;
        }

        private static double? Number(TelemetryState state, string property)
        {
            return Computed.Number(state.Manager.GetPropertyValue(Raw + property));
        }
    }
}
