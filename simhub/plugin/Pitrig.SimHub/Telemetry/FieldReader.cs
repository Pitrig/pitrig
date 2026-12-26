using System;
using System.Collections.Generic;
using System.Globalization;
using System.Text;
using SimHub.Plugins;

namespace Pitrig.SimHub
{
    internal static class FieldReader
    {
        public static readonly CultureInfo Culture = CultureInfo.InvariantCulture;

        internal const int ValueCapacity = 63;
        private const double SecondsPerMinute = 60;

        public static string Read(TelemetryState state, TelemetryField field)
        {
            var sharedFirst = state.TeamLinqFirst;
            var first = sharedFirst ? Shared(state, field, out var held) : Own(state, field, out held);
            if (held || !state.TeamLinqAvailable) return first ?? field.Fallback;
            var second = sharedFirst ? Own(state, field, out held) : Shared(state, field, out held);
            return held ? second : first ?? field.Fallback;
        }

        private static string Own(TelemetryState state, TelemetryField field, out bool held)
        {
            held = false;
            var source = SourceOf(field, state.GameName);
            try
            {
                var value = source != null
                    ? state.Status == null ? null : GameValue(state.Manager, source)
                    : field.Computation == FieldComputation.None
                        ? Property(state.Manager, field)
                        : Converted(state.Manager, field, Computed.Evaluate(state, field.Computation));
                if (source == null && Unreported(field, value)) return null;
                var text = Formatted(field, value, source == null ? field.Scale : 1, out held);
                if (source == null && !state.TeamLinqFirst && MayBeUnread(field, text)) held = false;
                return text;
            }
            catch (Exception exception) when (exception is FormatException ||
                                              exception is InvalidCastException ||
                                              exception is OverflowException)
            {
                return null;
            }
        }

        private static bool Unreported(TelemetryField field, object value)
        {
            return field.Conversion == FieldConversion.Boolean && RawNumber(value) < 0;
        }

        private static bool MayBeUnread(TelemetryField field, string text)
        {
            return field.Property != null && field.Games != null && text == "0";
        }

        private static string Shared(TelemetryState state, TelemetryField field, out bool held)
        {
            held = false;
            try
            {
                var provided = Provided(state, field);
                return provided == null ? null : Formatted(field, Converted(state.Manager, field, provided), 1, out held);
            }
            catch (Exception exception) when (exception is FormatException ||
                                              exception is InvalidCastException ||
                                              exception is OverflowException)
            {
                return null;
            }
        }

        private static string Formatted(TelemetryField field, object value, double scale, out bool held)
        {
            var text = value == null ? null : Format(field, value, scale);
            held = !string.IsNullOrWhiteSpace(text) && !(value is TimeSpan span && span <= TimeSpan.Zero);
            return text;
        }

        private static object Provided(TelemetryState state, TelemetryField field)
        {
            if (field.TeamLinq == null || state.Status == null) return null;
            foreach (var provider in field.TeamLinq)
            {
                if (provider.Games != null && Array.IndexOf(provider.Games, state.GameName) < 0) continue;
                if (provider.SpeedUnit != null && !TeamLinq.SpeedIn(state, provider.SpeedUnit)) continue;
                var raw = state.Manager.GetPropertyValue(provider.Property);
                if (raw is TimeSpan span)
                {
                    if (span <= TimeSpan.Zero) continue;
                    return field.Conversion == FieldConversion.TimespanMs ? (object)span : span.TotalMilliseconds;
                }
                if (field.Conversion == FieldConversion.TimespanMs) continue;
                if (field.Conversion == FieldConversion.Text)
                {
                    if (string.IsNullOrWhiteSpace(raw as string)) continue;
                    return raw;
                }
                if (field.Conversion == FieldConversion.Boolean)
                {
                    if (RawNumber(raw) is double reported) return reported > 0;
                    continue;
                }
                var number = ProvidedNumber(provider, raw);
                if (number != null && !Unavailable(field, number.Value)) return number.Value;
            }
            return null;
        }

        private static double? ProvidedNumber(ProviderSource provider, object raw)
        {
            if (!(RawNumber(raw) is double number)) return null;
            if (provider.Values != null) number = provider.Values.TryGetValue(number, out var mapped) ? mapped : 0;
            number *= provider.Scale;
            return Finite(number) && (provider.Signed ? number != 0 : number > 0) ? number : (double?)null;
        }

        internal static string Line(object value)
        {
            var text = (Convert.ToString(value, Culture) ?? string.Empty).Replace('\r', ' ').Replace('\n', ' ');
            return text.Length == 0 ? null : Bounded(text);
        }

        internal static double? RawNumber(object raw)
        {
            if (raw is bool flag) return flag ? 1 : 0;
            return raw != null && double.TryParse(Convert.ToString(raw, Culture), NumberStyles.Float, Culture, out var number)
                ? number
                : (double?)null;
        }

        private static GameSource SourceOf(TelemetryField field, string game)
        {
            if (field.Games == null || game == null) return null;
            foreach (var source in field.Games)
            {
                if (string.Equals(source.Game, game, StringComparison.Ordinal)) return source;
            }
            return null;
        }

        private static object GameValue(PluginManager pluginManager, GameSource source)
        {
            var raw = pluginManager.GetPropertyValue(source.Property);
            if (raw == null) return null;
            if (source.Bit >= 0) return (((long)Convert.ToDouble(raw, Culture) >> source.Bit) & 1) == 1;
            if (source.Values != null) return source.Values.TryGetValue(Key(raw), out var mapped) ? mapped : source.Fallback;
            if (source.Clock) return Clock(Convert.ToDouble(raw, Culture));
            return source.Scale == 1 ? raw : (object)(Convert.ToDouble(raw, Culture) * source.Scale);
        }

        private static string Key(object raw)
        {
            if (raw is bool flag) return flag ? "1" : "0";
            if (raw is string text) return text;
            return Convert.ToDouble(raw, Culture).ToString("R", Culture);
        }

        private static string Clock(double seconds)
        {
            if (!(seconds >= 0) || double.IsInfinity(seconds)) return null;
            var minutes = (long)(seconds / SecondsPerMinute);
            return string.Format(Culture, "{0:00}:{1:00}", minutes / 60 % 24, minutes % 60);
        }

        private static object Property(PluginManager pluginManager, TelemetryField field)
        {
            if (field.Property == null) return null;
            var value = pluginManager.GetPropertyValue(field.Property);
            if (value == null && field.PropertyFallback != null)
            {
                value = pluginManager.GetPropertyValue(field.PropertyFallback);
            }
            return Converted(pluginManager, field, value);
        }

        private static object Converted(PluginManager pluginManager, TelemetryField field, object value)
        {
            if (value == null || field.UnitFactors == null) return value;
            var unit = pluginManager.GetPropertyValue(field.UnitProperty) as string;
            return Localized(Convert.ToDouble(value, Culture), unit, field.UnitFactors, field.UnitOffsets);
        }

        public static double? Localized(double value, string unit, Dictionary<string, double> factors,
            Dictionary<string, double> offsets = null)
        {
            if (unit == null || !factors.TryGetValue(unit, out var factor)) return null;
            return value * factor + (offsets != null && offsets.TryGetValue(unit, out var offset) ? offset : 0);
        }

        private static string Format(TelemetryField field, object value, double scale)
        {
            if (value is double real && !Finite(real) || value is float single && !Finite(single)) return null;
            switch (field.Conversion)
            {
                case FieldConversion.Boolean:
                    return Convert.ToBoolean(value) ? "1" : "0";
                case FieldConversion.Text:
                    return Line(value);
                case FieldConversion.TimespanMs:
                    return value is TimeSpan span && span.TotalMilliseconds <= uint.MaxValue
                        ? Number(field, span.TotalMilliseconds, "0")
                        : null;
                default:
                    return Number(field, Convert.ToDouble(value, Culture) * scale, field.Format);
            }
        }

        private static bool Finite(double number)
        {
            return !double.IsNaN(number) && !double.IsInfinity(number);
        }

        private static string Number(TelemetryField field, double number, string format)
        {
            return !Finite(number) || Unavailable(field, number)
                ? null
                : number.ToString(StepFormat(field, number) ?? format, Culture);
        }

        private static string StepFormat(TelemetryField field, double number)
        {
            if (field.FormatSteps == null) return null;
            var size = Math.Abs(number);
            foreach (var step in field.FormatSteps)
            {
                if (step.Inclusive ? size <= step.Limit : size < step.Limit) return step.Format;
            }
            return null;
        }

        private static bool Unavailable(TelemetryField field, double number)
        {
            switch (field.UnavailableWhen)
            {
                case FieldComparison.Below:
                    return number < field.UnavailableValue;
                case FieldComparison.AtOrBelow:
                    return number <= field.UnavailableValue;
                default:
                    return false;
            }
        }

        private static string Bounded(string text)
        {
            if (Encoding.UTF8.GetByteCount(text) <= ValueCapacity) return text;
            var count = Math.Min(text.Length, ValueCapacity);
            while (count > 0 && (char.IsHighSurrogate(text[count - 1]) ||
                                 Encoding.UTF8.GetByteCount(text.Substring(0, count)) > ValueCapacity))
            {
                count -= 1;
            }
            return text.Substring(0, count);
        }
    }
}
