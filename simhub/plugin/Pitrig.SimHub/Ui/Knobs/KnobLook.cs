using System.Collections.Generic;
using System.Globalization;
using System.Windows.Media;

namespace Pitrig.SimHub
{
    internal sealed class KnobLook
    {
        public const string Nothing = "–";

        private const byte Neutral = 0x80;
        private const string WholeFormat = "0";
        private const string MeasuredFormat = "0.0";

        private static readonly KnobLook Unset = new KnobLook(Nothing, UiText.KnobsUnset, 0x9A, 0x9E, 0xA8);

        private static readonly Dictionary<string, KnobLook> Looks = new Dictionary<string, KnobLook>
        {
            { CarSetting.Tc, new KnobLook("TC", UiText.KnobsNamesTc, 0x3B, 0xA7, 0xFF) },
            { CarSetting.TcCut, new KnobLook("CUT", UiText.KnobsNamesTcCut, 0xA9, 0x7B, 0xFF) },
            { CarSetting.TcSlip, new KnobLook("SLIP", UiText.KnobsNamesTcSlip, 0x4F, 0xD1, 0xC5) },
            { CarSetting.Tc2, new KnobLook("TC2", UiText.KnobsNamesTc2, 0xA9, 0x7B, 0xFF) },
            { CarSetting.Abs, new KnobLook("ABS", UiText.KnobsNamesAbs, 0xFF, 0xC4, 0x00) },
            { CarSetting.BrakeBias, new KnobLook("BIAS", UiText.KnobsNamesBrakeBias, 0xFF, 0x6B, 0x6B) },
            { CarSetting.BrakeMigration, new KnobLook("MIG", UiText.KnobsNamesBrakeMigration, 0xFF, 0x9F, 0x43) },
            { CarSetting.FrontBar, new KnobLook("ARB-F", UiText.KnobsNamesFrontBar, 0xF4, 0x72, 0xB6) },
            { CarSetting.RearBar, new KnobLook("ARB-R", UiText.KnobsNamesRearBar, 0x9A, 0xD6, 0x5B) },
            { CarSetting.EngineMap, new KnobLook("MAP", UiText.KnobsNamesEngineMap, 0x35, 0xC4, 0x6A) },
            { CarSetting.EngineBrake, new KnobLook("EB", UiText.KnobsNamesEngineBrake, 0xFF, 0x9F, 0x43) },
            { CarSetting.ErsDeploy, new KnobLook("DEP", UiText.KnobsNamesErsDeploy, 0x35, 0xC4, 0x6A) },
            { CarSetting.ErsRecovery, new KnobLook("REC", UiText.KnobsNamesErsRecovery, 0xF4, 0x72, 0xB6) },
            { CarSetting.Turbo, new KnobLook("BOOST", UiText.KnobsNamesTurbo, 0x4F, 0xD1, 0xC5) },
            { CarSetting.DiffPower, new KnobLook("D-PWR", UiText.KnobsNamesDiffPower, 0xFF, 0xC4, 0x00) },
            { CarSetting.DiffCoast, new KnobLook("D-CST", UiText.KnobsNamesDiffCoast, 0xFF, 0x9F, 0x43) }
        };

        private KnobLook(string code, string name, byte red, byte green, byte blue)
        {
            Code = code;
            Name = name;
            Accent = Solid(byte.MaxValue, red, green, blue);
        }

        public string Code { get; }

        public string Name { get; }

        public Brush Accent { get; }

        public static KnobLook Of(CarSetting setting)
        {
            return setting == null ? Unset : Looks[setting.Id];
        }

        public static string Text(CarSetting setting, double? value)
        {
            return value?.ToString(setting.Measured ? MeasuredFormat : WholeFormat, CultureInfo.InvariantCulture) ?? string.Empty;
        }

        public static string Whole(int number)
        {
            return number.ToString(WholeFormat, CultureInfo.InvariantCulture);
        }

        public static Brush Veil(byte alpha)
        {
            return Solid(alpha, Neutral, Neutral, Neutral);
        }

        public static Brush Solid(byte alpha, byte red, byte green, byte blue)
        {
            var brush = new SolidColorBrush(Color.FromArgb(alpha, red, green, blue));
            brush.Freeze();
            return brush;
        }
    }
}
