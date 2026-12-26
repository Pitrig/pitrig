using System;
using System.Globalization;

namespace Pitrig.SimHub
{
    internal static class OwnText
    {
        private const string NumberFormat = "0.###";
        private const string WholeFormat = "0";
        private const string HoursFormat = "00";
        private const string TimeFormat = "\\:mm\\:ss\\.fff";

        public static char LetterOf(object value)
        {
            switch (value)
            {
                case bool _:
                    return TelemetryCatalog.OwnFieldBoolean;
                case string _:
                case char _:
                case DateTime _:
                case Enum _:
                    return TelemetryCatalog.OwnFieldText;
                case TimeSpan _:
                case int _:
                case long _:
                case short _:
                case byte _:
                case sbyte _:
                case ushort _:
                case uint _:
                case ulong _:
                    return TelemetryCatalog.OwnFieldInt32;
                case double _:
                case float _:
                    return TelemetryCatalog.OwnFieldFloat32;
                default:
                    return Number(value) == null ? TelemetryCatalog.OwnFieldText : TelemetryCatalog.OwnFieldFloat32;
            }
        }

        public static bool IsEmpty(char letter, object value)
        {
            if (value == null || value is string text && string.IsNullOrWhiteSpace(text)) return true;
            var number = Number(value);
            return number == null && (value is double || value is float) ||
                   letter == TelemetryCatalog.OwnFieldBoolean && number < 0;
        }

        public static string Of(char letter, object value)
        {
            switch (letter)
            {
                case TelemetryCatalog.OwnFieldFloat32:
                    return Bounded(Number(value), float.MaxValue)?.ToString(NumberFormat, FieldReader.Culture);
                case TelemetryCatalog.OwnFieldInt32:
                    return Bounded(Rounded(Number(value)), int.MaxValue)?.ToString(WholeFormat, FieldReader.Culture);
                case TelemetryCatalog.OwnFieldBoolean:
                    return OnOff(value);
                default:
                    return Line(value);
            }
        }

        public static string Line(object value)
        {
            switch (value)
            {
                case TimeSpan span:
                    return Clock(span);
                case double _:
                case float _:
                case decimal _:
                    return FieldReader.Line(Number(value)?.ToString(NumberFormat, FieldReader.Culture));
                default:
                    return FieldReader.Line(value);
            }
        }

        private static string Clock(TimeSpan span)
        {
            var length = span.Duration();
            return (span < TimeSpan.Zero ? "-" : string.Empty) +
                   Math.Floor(length.TotalHours).ToString(HoursFormat, FieldReader.Culture) +
                   length.ToString(TimeFormat, FieldReader.Culture);
        }

        private static string OnOff(object value)
        {
            if (value is string text && bool.TryParse(text.Trim(), out var named)) return named ? "1" : "0";
            var number = Number(value);
            return number >= 0 ? number > 0 ? "1" : "0" : null;
        }

        private static double? Number(object value)
        {
            if (value is TimeSpan span) return span.TotalMilliseconds;
            if (value is Enum) return Convert.ToDouble(value, FieldReader.Culture);
            var number = FieldReader.RawNumber(value);
            if (number == null && value is string text &&
                double.TryParse(text, NumberStyles.Float, CultureInfo.CurrentCulture, out var local)) number = local;
            return number is double known && (double.IsNaN(known) || double.IsInfinity(known)) ? null : number;
        }

        private static double? Rounded(double? number)
        {
            return number == null ? (double?)null : Math.Round(number.Value, MidpointRounding.AwayFromZero);
        }

        private static double? Bounded(double? number, double limit)
        {
            return number == null || Math.Abs(number.Value) > limit ? null : number;
        }
    }
}
