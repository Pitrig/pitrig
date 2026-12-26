using System;
using System.Collections.Generic;
using System.Globalization;

namespace Pitrig.SimHub
{
    internal static class VehicleSettings
    {
        private const string Iracing = TelemetryCatalog.GameIracing;
        private const string Ac = TelemetryCatalog.GameAc;
        private const string Ams2 = TelemetryCatalog.GameAms2;
        private const string F1Prefix = "F120";
        private const string IracingBrakeBias = "DataCorePlugin.GameRawData.Telemetry.dcBrakeBias";
        private const string IracingBrakeBiasFine = "DataCorePlugin.GameRawData.Telemetry.dcBrakeBiasFine";
        private const string IracingDeployMode = "DataCorePlugin.GameRawData.Telemetry.dcMGUKDeployMode";
        private const string IracingBatteryShare = "DataCorePlugin.GameRawData.Telemetry.EnergyERSBatteryPct";
        private const string IracingDrs = "DataCorePlugin.GameRawData.Telemetry.DRS_Status";
        private const string F1DeployMode = "DataCorePlugin.GameRawData.PlayerCarStatusData.m_ersDeployMode";
        private const string Ams2DeployMode = "DataCorePlugin.GameRawData.mErsDeploymentMode";
        private const string PowerLevel = "DataCorePlugin.GameRawData.Physics.ErsPowerLevel";
        private const string RecoveryLevel = "DataCorePlugin.GameRawData.Physics.ErsRecoveryLevel";
        private const string KersCharge = "DataCorePlugin.GameRawData.Physics.KersCharge";
        private const string AcHasErs = "DataCorePlugin.GameRawData.StaticInfo.HasERS";
        private const string AcDrsAvailable = "DataCorePlugin.GameRawData.Physics.DrsAvailable";
        private const string AcDrsEnabled = "DataCorePlugin.GameRawData.Physics.DrsEnabled";
        private const string AcHasDrs = "DataCorePlugin.GameRawData.StaticInfo.HasDRS";
        private const string TcLevelProperty = "DataCorePlugin.GameData.TCLevel";
        private const string CspValid = "DataCorePlugin.GameRawData.CSP.IsValid";
        private const string CspTcMode = "DataCorePlugin.GameRawData.CSP.Car.TractionControlMode";
        private const string CspTcModes = "DataCorePlugin.GameRawData.CSP.Car.TractionControlModes";
        private const string AbsLevelProperty = "DataCorePlugin.GameData.ABSLevel";
        private const string CspAbsMode = "DataCorePlugin.GameRawData.CSP.Car.AbsMode";
        private const string CspAbsModes = "DataCorePlugin.GameRawData.CSP.Car.AbsModes";
        private const string AccGame = TelemetryCatalog.GameAcc;
        private const string AccFlashingLights = "FlashingLights";
        private const string FlashingLightsProperty = "DataCorePlugin.GameData.NewData.HeadlightFlashActive";
        private const string SharedFlashingLights = "Info.FlashingLights";
        private const string SharedDrs = "DRS.Status";
        private const string SharedEngineMap = "Vehicle.EngineMap";
        private const int DrsNone = 0;
        private const int DrsClosed = 1;
        private const int IracingDrsAvailable = 2;
        private const int IracingDrsOpen = 3;
        private const double Hundred = 100;

        private static readonly string[] F1DeployNames = { "NONE", "MEDIUM", "HOTLAP", "OVERTAKE" };

        private static readonly Dictionary<string, string[]> DeployNames = new Dictionary<string, string[]>
        {
            { "F12019", new[] { "NONE", "LOW", "MEDIUM", "HIGH", "OVERTAKE", "HOTLAP" } },
            { "F12020", new[] { "NONE", "MEDIUM", "OVERTAKE", "HOTLAP" } },
            { "F12021", F1DeployNames },
            { "F12022", F1DeployNames },
            { "F12023", F1DeployNames },
            { "F12024", F1DeployNames },
            { "F12025", F1DeployNames },
            { Ams2, new[] { null, "OFF", "BUILD", "BALANCED", "ATTACK", "QUAL" } },
        };

        public static double? BrakeBias(TelemetryState state)
        {
            var status = state.Status;
            if (status == null) return null;
            if (state.GameName != Iracing) return status.BrakeBias;
            return Raw(state, IracingBrakeBias) + (Raw(state, IracingBrakeBiasFine) ?? 0);
        }

        public static double? TractionControlLevel(TelemetryState state)
        {
            return AidLevel(state, TcLevelProperty, CspTcMode, CspTcModes);
        }

        public static double? AbsLevel(TelemetryState state)
        {
            return AidLevel(state, AbsLevelProperty, CspAbsMode, CspAbsModes);
        }

        public static string EngineMap(TelemetryState state)
        {
            var map = TeamLinq.First(state, SharedEngineMap, (shared, name) => TeamLinq.Positive(shared, name),
                (own, name) => own.Status?.EngineMap is int value && value >= 0 ? value : (double?)null);
            return map >= 0 ? Text(map.Value) : null;
        }

        public static string ErsDeployMode(TelemetryState state)
        {
            if (state.Status == null || !HasHybrid(state)) return null;
            var game = state.GameName ?? string.Empty;
            var reported = Raw(state, DeployProperty(game));
            if (reported == null) return null;
            var mode = (int)reported.Value;
            return DeployNames.TryGetValue(game, out var names) && mode >= 0 && mode < names.Length
                ? names[mode]
                : "MODE " + mode.ToString(CultureInfo.InvariantCulture);
        }

        public static double? ErsDeployIndex(TelemetryState state)
        {
            if (state.Status == null || !HasHybrid(state)) return null;
            var reported = Raw(state, DeployProperty(state.GameName ?? string.Empty));
            return reported == null ? (double?)null : (int)reported.Value;
        }

        public static string ErsRecoveryMode(TelemetryState state)
        {
            if (state.Status == null) return null;
            var level = Raw(state, RecoveryLevel);
            return level == null ? null : Text(level.Value);
        }

        public static double? ErsPercent(TelemetryState state)
        {
            if (state.Status == null || !HasHybrid(state)) return null;
            return Math.Round(BatteryPercent(state) ?? 0, MidpointRounding.AwayFromZero);
        }

        public static bool? DrsAvailable(TelemetryState state)
        {
            var status = state.Status;
            if (status == null) return null;
            switch (state.GameName)
            {
                case Iracing:
                    return Drs(state) == IracingDrsAvailable;
                case Ac:
                    return AcDrsAvailableNow(state);
                default:
                    return status.DRSAvailable != 0;
            }
        }

        public static bool? DrsActive(TelemetryState state)
        {
            var status = state.Status;
            if (status == null) return null;
            switch (state.GameName)
            {
                case Iracing:
                    return Drs(state) == IracingDrsOpen;
                case Ac:
                    return AcDrsEnabledNow(state);
                default:
                    return status.DRSEnabled != 0;
            }
        }

        public static int? DrsState(TelemetryState state)
        {
            if (state.Status == null) return null;
            switch (state.GameName)
            {
                case Iracing:
                    return Drs(state);
                case Ac:
                    if (!AcDrs(state, SharedDrs, (own, name) => Raw(own, AcHasDrs) is double has ? has > 0 : (bool?)null))
                    {
                        return DrsNone;
                    }
                    if (AcDrsEnabledNow(state)) return IracingDrsOpen;
                    return AcDrsAvailableNow(state) ? IracingDrsAvailable : DrsClosed;
                default:
                    return null;
            }
        }

        public static bool? FlashingLights(TelemetryState state)
        {
            if (state.Status == null) return null;
            if (state.GameName == AccGame) return Computed.Reported(AccGraphics.Read(state, AccFlashingLights));
            var generic = Computed.Reported(state.Manager.GetPropertyValue(FlashingLightsProperty));
            return generic == true ? generic : TeamLinq.Switch(state, SharedFlashingLights) ?? generic;
        }

        private static double? AidLevel(TelemetryState state, string level, string mode, string modes)
        {
            var custom = state.GameName == Ac && Raw(state, CspValid) > 0 && Raw(state, modes) > 0;
            return Raw(state, custom ? mode : level);
        }

        private static bool HasHybrid(TelemetryState state)
        {
            return state.GameName == Ac ? Raw(state, AcHasErs) > 0 : state.HybridSeen;
        }

        internal static double? BatteryPercent(TelemetryState state)
        {
            switch (state.GameName)
            {
                case Iracing:
                    return Raw(state, IracingBatteryShare) * Hundred;
                case Ac:
                    return Raw(state, KersCharge) * Hundred;
                default:
                    return state.Status.ERSPercent;
            }
        }

        private static string DeployProperty(string game)
        {
            if (game == Iracing) return IracingDeployMode;
            if (game == Ams2) return Ams2DeployMode;
            return game.StartsWith(F1Prefix, StringComparison.Ordinal) ? F1DeployMode : PowerLevel;
        }

        private static int Drs(TelemetryState state)
        {
            return (int)(TeamLinq.First(state, SharedDrs, (shared, name) => TeamLinq.Number(shared, name),
                (own, name) => Whole(own, IracingDrs)) ?? 0);
        }

        private static bool AcDrsEnabledNow(TelemetryState state)
        {
            return AcDrs(state, "DRS.Enabled", (own, name) => NonZero(Whole(own, AcDrsEnabled)));
        }

        private static bool AcDrsAvailableNow(TelemetryState state)
        {
            return AcDrs(state, "DRS.Available", (own, name) => NonZero(Whole(own, AcDrsAvailable)));
        }

        private static bool AcDrs(TelemetryState state, string shared, Func<TelemetryState, string, bool?> own)
        {
            return TeamLinq.First(state, shared, (current, name) => TeamLinq.Switch(current, name), own) == true;
        }

        private static bool? NonZero(int? value)
        {
            return value.HasValue ? value.Value != 0 : (bool?)null;
        }

        private static int? Whole(TelemetryState state, string property)
        {
            var raw = state.Manager.GetPropertyValue(property);
            return raw == null ? (int?)null : Computed.Integer(raw);
        }

        private static double? Raw(TelemetryState state, string property)
        {
            return Computed.Number(state.Manager.GetPropertyValue(property));
        }

        private static string Text(double value)
        {
            return value.ToString(CultureInfo.InvariantCulture);
        }
    }
}
