using System;
using System.Globalization;

namespace Pitrig.SimHub
{
    internal static class TeamLinq
    {
        private const string Prefix = "LovelyPlugin.TeamLINQ.";
        private const string SpeedUnit = "Unit.Speed";

        public static double? First(TelemetryState state, Func<TelemetryState, double?> shared,
            Func<TelemetryState, double?> own)
        {
            return First(state, shared, own, out _);
        }

        public static double? First(TelemetryState state, Func<TelemetryState, double?> shared,
            Func<TelemetryState, double?> own, out bool fromShared)
        {
            var sharedFirst = state.TeamLinqFirst;
            var first = sharedFirst ? shared(state) : own(state);
            fromShared = sharedFirst && Holds(first);
            if (Holds(first)) return first;
            var second = sharedFirst ? own(state) : shared(state);
            fromShared = !sharedFirst && Holds(second);
            return Holds(second) ? second : null;
        }

        public static double? First<TKey>(TelemetryState state, TKey key, Func<TelemetryState, TKey, double?> shared,
            Func<TelemetryState, TKey, double?> own)
        {
            var first = state.TeamLinqFirst ? shared(state, key) : own(state, key);
            if (Holds(first)) return first;
            var second = state.TeamLinqFirst ? own(state, key) : shared(state, key);
            return Holds(second) ? second : null;
        }

        public static bool? First(TelemetryState state, Func<TelemetryState, bool?> shared, Func<TelemetryState, bool?> own,
            out bool fromShared)
        {
            var sharedFirst = state.TeamLinqFirst;
            var first = sharedFirst ? shared(state) : own(state);
            fromShared = sharedFirst && first.HasValue;
            if (first.HasValue) return first;
            var second = sharedFirst ? own(state) : shared(state);
            fromShared = !sharedFirst && second.HasValue;
            return second;
        }

        public static bool? First<TKey>(TelemetryState state, TKey key, Func<TelemetryState, TKey, bool?> shared,
            Func<TelemetryState, TKey, bool?> own)
        {
            return state.TeamLinqFirst ? shared(state, key) ?? own(state, key) : own(state, key) ?? shared(state, key);
        }

        public static string FirstText<TKey>(TelemetryState state, TKey key, Func<TelemetryState, TKey, string> shared,
            Func<TelemetryState, TKey, string> own)
        {
            var first = state.TeamLinqFirst ? shared(state, key) : own(state, key);
            if (!string.IsNullOrWhiteSpace(first)) return first;
            var second = state.TeamLinqFirst ? own(state, key) : shared(state, key);
            return string.IsNullOrWhiteSpace(second) ? null : second;
        }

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

        public static double? Signed(TelemetryState state, string name)
        {
            var number = Number(state, name);
            return number != 0 ? number : null;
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
            return state.TeamLinqAvailable ? state.Manager.GetPropertyValue(Prefix + name) : null;
        }

        private static bool Holds(double? value)
        {
            return value.HasValue && !double.IsNaN(value.Value);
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
