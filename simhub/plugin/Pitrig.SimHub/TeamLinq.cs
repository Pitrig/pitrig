using System;
using System.Globalization;

namespace Pitrig.SimHub
{
    internal static class TeamLinq
    {
        private const string Prefix = "LovelyPlugin.TeamLINQ.";
        private const string SpeedUnit = "Unit.Speed";

        public static bool Flag(TelemetryState state, string name)
        {
            var raw = Raw(state, name);
            return raw is bool flag ? flag : Parsed(raw) > 0;
        }

        public static bool? Switch(TelemetryState state, string name)
        {
            var raw = Raw(state, name);
            return raw is bool flag ? flag : Parsed(raw) is double number ? number > 0 : (bool?)null;
        }

        public static string Text(TelemetryState state, string name)
        {
            var text = Raw(state, name)?.ToString().Trim();
            return string.IsNullOrEmpty(text) ? null : text;
        }

        public static double? Number(TelemetryState state, string name)
        {
            return Parsed(Raw(state, name));
        }

        public static double? Positive(TelemetryState state, string name)
        {
            var number = Number(state, name);
            return number > 0 ? number : null;
        }

        public static double? Seconds(TelemetryState state, string name)
        {
            return Raw(state, name) is TimeSpan span ? Computed.Seconds(span) : Positive(state, name) / 1000;
        }

        public static bool SpeedIn(TelemetryState state, string unit)
        {
            return string.Equals(Raw(state, SpeedUnit) as string, unit, StringComparison.OrdinalIgnoreCase);
        }

        private static object Raw(TelemetryState state, string name)
        {
            return state.UseTeamLinq ? state.Manager.GetPropertyValue(Prefix + name) : null;
        }

        private static double? Parsed(object raw)
        {
            if (raw == null) return null;
            if (!double.TryParse(Convert.ToString(raw, CultureInfo.InvariantCulture), NumberStyles.Float,
                    CultureInfo.InvariantCulture, out var value)) return null;
            return double.IsNaN(value) || double.IsInfinity(value) ? (double?)null : value;
        }
    }
}
