using System.Collections.Generic;
using System.Globalization;
using System.Windows.Media;

namespace Pitrig.SimHub
{
    internal sealed class KnobLook
    {
        public const string Nothing = "–";

        private const string WholeFormat = "0";
        private const string MeasuredFormat = "0.0";

        private static readonly KnobLook Unset = new KnobLook(Nothing, UiText.KnobsUnset, 0xFF9A9EA8);

        private static readonly Dictionary<string, KnobLook> Looks = new Dictionary<string, KnobLook>
        {
            { CarSetting.Tc, new KnobLook("TC", UiText.KnobsNamesTc, 0xFF3BA7FF) },
            { CarSetting.TcCut, new KnobLook("CUT", UiText.KnobsNamesTcCut, 0xFFA97BFF) },
            { CarSetting.TcSlip, new KnobLook("SLIP", UiText.KnobsNamesTcSlip, 0xFF4FD1C5) },
            { CarSetting.Tc2, new KnobLook("TC2", UiText.KnobsNamesTc2, 0xFFA97BFF) },
            { CarSetting.Abs, new KnobLook("ABS", UiText.KnobsNamesAbs, 0xFFFFC400) },
            { CarSetting.BrakeBias, new KnobLook("BIAS", UiText.KnobsNamesBrakeBias, 0xFFFF6B6B) },
            { CarSetting.BrakeMigration, new KnobLook("MIG", UiText.KnobsNamesBrakeMigration, 0xFFFF9F43) },
            { CarSetting.FrontBar, new KnobLook("ARB-F", UiText.KnobsNamesFrontBar, 0xFFF472B6) },
            { CarSetting.RearBar, new KnobLook("ARB-R", UiText.KnobsNamesRearBar, 0xFF9AD65B) },
            { CarSetting.EngineMap, new KnobLook("MAP", UiText.KnobsNamesEngineMap, 0xFF35C46A) },
            { CarSetting.EngineBrake, new KnobLook("EB", UiText.KnobsNamesEngineBrake, 0xFFFF9F43) },
            { CarSetting.ErsDeploy, new KnobLook("DEP", UiText.KnobsNamesErsDeploy, 0xFF35C46A) },
            { CarSetting.ErsRecovery, new KnobLook("REC", UiText.KnobsNamesErsRecovery, 0xFFF472B6) },
            { CarSetting.Turbo, new KnobLook("BOOST", UiText.KnobsNamesTurbo, 0xFF4FD1C5) },
            { CarSetting.DiffPower, new KnobLook("D-PWR", UiText.KnobsNamesDiffPower, 0xFFFFC400) },
            { CarSetting.DiffCoast, new KnobLook("D-CST", UiText.KnobsNamesDiffCoast, 0xFFFF9F43) }
        };

        private KnobLook(string code, string name, uint accent)
        {
            Code = code;
            Name = name;
            Accent = Paint.Solid(accent);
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
    }
}
