using System.Collections.Generic;

namespace Pitrig.SimHub
{
    internal static class FlagBits
    {
        private const string NewData = "DataCorePlugin.GameData.NewData.";
        private const string FlagName = NewData + "Flag_Name";

        private static readonly Dictionary<string, RaceFlags> SimHubFlags = new Dictionary<string, RaceFlags>
        {
            { "Flag_Green", RaceFlags.Green }, { "Flag_Yellow", RaceFlags.Yellow }, { "Flag_Blue", RaceFlags.Blue },
            { "Flag_White", RaceFlags.White }, { "Flag_Black", RaceFlags.Black }, { "Flag_Checkered", RaceFlags.Checkered },
            { "Flag_Orange", RaceFlags.BlackOrange }, { "Flag_Red", RaceFlags.Red }, { "Flag_Debris", RaceFlags.Debris },
            { "Flag_FullCourseCaution", RaceFlags.FullCourseYellow }, { "Flag_OneLapToGreen", RaceFlags.OneToGreen },
            { "Flag_FurledBlack", RaceFlags.FurledBlack }, { "Flag_Disqualified", RaceFlags.Disqualified }
        };

        public static double? Value(TelemetryState state)
        {
            if (state.Status == null) return null;
            var flags = GameFlags.Shown(state);
            foreach (var flag in SimHubFlags)
            {
                if (Shown(state, flag.Key)) flags |= flag.Value;
            }
            return (int)flags;
        }

        public static double? Primary(TelemetryState state)
        {
            if (state.Status == null) return null;
            var name = state.Manager.GetPropertyValue(FlagName)?.ToString()?.Trim();
            if (string.IsNullOrEmpty(name)) return 0;
            return TelemetryCatalog.FlagCodes.TryGetValue(name, out var code) ? code : (double?)null;
        }

        private static bool Shown(TelemetryState state, string flag)
        {
            return TeamLinq.First(state, flag, (shared, name) => TeamLinq.Switch(shared, name.Replace('_', '.')),
                (own, name) => Computed.Reported(own.Manager.GetPropertyValue(NewData + name))) == true;
        }
    }
}
