using System.Windows;

namespace Pitrig.SimHub
{
    internal static class TemperatureSettings
    {
        private static readonly NumberLimits Tyre = new NumberLimits(0, 150, 1);
        private static readonly NumberLimits Brake = new NumberLimits(0, 1200, 10);

        public static UIElement Section(SettingRows rows)
        {
            return PageParts.Section(UiText.SettingsTemperatures,
                PageParts.Caption(UiText.SettingsTemperaturesHint),
                rows.Window(UiText.SettingsDryTyres, Tyre,
                    TelemetryCatalog.ParameterDryTyreFrom, TelemetryCatalog.ParameterDryTyreTo,
                    settings => settings.DryTyreFrom, settings => settings.DryTyreTo,
                    (settings, from, to) =>
                    {
                        settings.DryTyreFrom = from;
                        settings.DryTyreTo = to;
                    }),
                rows.Window(UiText.SettingsWetTyres, Tyre,
                    TelemetryCatalog.ParameterWetTyreFrom, TelemetryCatalog.ParameterWetTyreTo,
                    settings => settings.WetTyreFrom, settings => settings.WetTyreTo,
                    (settings, from, to) =>
                    {
                        settings.WetTyreFrom = from;
                        settings.WetTyreTo = to;
                    }),
                rows.Window(UiText.SettingsFrontBrakes, Brake,
                    TelemetryCatalog.ParameterFrontBrakeFrom, TelemetryCatalog.ParameterFrontBrakeTo,
                    settings => settings.FrontBrakeFrom, settings => settings.FrontBrakeTo,
                    (settings, from, to) =>
                    {
                        settings.FrontBrakeFrom = from;
                        settings.FrontBrakeTo = to;
                    }),
                rows.Window(UiText.SettingsRearBrakes, Brake,
                    TelemetryCatalog.ParameterRearBrakeFrom, TelemetryCatalog.ParameterRearBrakeTo,
                    settings => settings.RearBrakeFrom, settings => settings.RearBrakeTo,
                    (settings, from, to) =>
                    {
                        settings.RearBrakeFrom = from;
                        settings.RearBrakeTo = to;
                    }),
                PageParts.Caption(UiText.SettingsGuideHint));
        }
    }
}
