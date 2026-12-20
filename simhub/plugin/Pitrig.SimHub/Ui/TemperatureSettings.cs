using System.Windows;

namespace Pitrig.SimHub
{
    internal static class TemperatureSettings
    {
        private static readonly NumberLimits DryTyre = new NumberLimits(TelemetryCatalog.ParameterDryTyreFromMinimum,
            TelemetryCatalog.ParameterDryTyreToMaximum, 1);
        private static readonly NumberLimits WetTyre = new NumberLimits(TelemetryCatalog.ParameterWetTyreFromMinimum,
            TelemetryCatalog.ParameterWetTyreToMaximum, 1);
        private static readonly NumberLimits FrontBrake = new NumberLimits(TelemetryCatalog.ParameterFrontBrakeFromMinimum,
            TelemetryCatalog.ParameterFrontBrakeToMaximum, 10);
        private static readonly NumberLimits RearBrake = new NumberLimits(TelemetryCatalog.ParameterRearBrakeFromMinimum,
            TelemetryCatalog.ParameterRearBrakeToMaximum, 10);

        public static UIElement Section(SettingRows rows)
        {
            return PageParts.Section(UiText.SettingsTemperatures,
                PageParts.Caption(UiText.SettingsTemperaturesHint),
                rows.Window(UiText.SettingsDryTyres, DryTyre,
                    TelemetryCatalog.ParameterDryTyreFrom, TelemetryCatalog.ParameterDryTyreTo,
                    settings => settings.DryTyreFrom, settings => settings.DryTyreTo,
                    (settings, from, to) =>
                    {
                        settings.DryTyreFrom = from;
                        settings.DryTyreTo = to;
                    }),
                rows.Window(UiText.SettingsWetTyres, WetTyre,
                    TelemetryCatalog.ParameterWetTyreFrom, TelemetryCatalog.ParameterWetTyreTo,
                    settings => settings.WetTyreFrom, settings => settings.WetTyreTo,
                    (settings, from, to) =>
                    {
                        settings.WetTyreFrom = from;
                        settings.WetTyreTo = to;
                    }),
                rows.Window(UiText.SettingsFrontBrakes, FrontBrake,
                    TelemetryCatalog.ParameterFrontBrakeFrom, TelemetryCatalog.ParameterFrontBrakeTo,
                    settings => settings.FrontBrakeFrom, settings => settings.FrontBrakeTo,
                    (settings, from, to) =>
                    {
                        settings.FrontBrakeFrom = from;
                        settings.FrontBrakeTo = to;
                    }),
                rows.Window(UiText.SettingsRearBrakes, RearBrake,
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
