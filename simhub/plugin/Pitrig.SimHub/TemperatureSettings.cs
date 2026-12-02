using System;
using System.Windows;
using SimHub.Plugins.UI;

namespace Pitrig.SimHub
{
    internal static class TemperatureSettings
    {
        private const double TyreLimit = 150;
        private const double BrakeLimit = 1200;
        private const double TyreStep = 1;
        private const double BrakeStep = 10;

        public static UIElement Section(PitrigPlugin plugin, Action<Action<PluginSettings>> change)
        {
            var settings = plugin.Settings;
            var section = PageParts.Section(UiText.SettingsTemperatures,
                PageParts.Caption(UiText.SettingsTemperaturesHint),
                PageParts.Text(UiText.SettingsDryTyres),
                Edge(UiText.SettingsFrom, TyreLimit, TyreStep, TelemetryCatalog.ParameterDryTyreFrom,
                    settings.DryTyreFrom, plugin, change, (target, value) => target.DryTyreFrom = value, current => current.DryTyreFrom),
                Edge(UiText.SettingsTo, TyreLimit, TyreStep, TelemetryCatalog.ParameterDryTyreTo,
                    settings.DryTyreTo, plugin, change, (target, value) => target.DryTyreTo = value, current => current.DryTyreTo),
                PageParts.Caption(UiText.SettingsDryTyresHint),
                PageParts.Text(UiText.SettingsWetTyres),
                Edge(UiText.SettingsFrom, TyreLimit, TyreStep, TelemetryCatalog.ParameterWetTyreFrom,
                    settings.WetTyreFrom, plugin, change, (target, value) => target.WetTyreFrom = value, current => current.WetTyreFrom),
                Edge(UiText.SettingsTo, TyreLimit, TyreStep, TelemetryCatalog.ParameterWetTyreTo,
                    settings.WetTyreTo, plugin, change, (target, value) => target.WetTyreTo = value, current => current.WetTyreTo),
                PageParts.Text(UiText.SettingsFrontBrakes),
                Edge(UiText.SettingsFrom, BrakeLimit, BrakeStep, TelemetryCatalog.ParameterFrontBrakeFrom,
                    settings.FrontBrakeFrom, plugin, change, (target, value) => target.FrontBrakeFrom = value, current => current.FrontBrakeFrom),
                Edge(UiText.SettingsTo, BrakeLimit, BrakeStep, TelemetryCatalog.ParameterFrontBrakeTo,
                    settings.FrontBrakeTo, plugin, change, (target, value) => target.FrontBrakeTo = value, current => current.FrontBrakeTo),
                PageParts.Text(UiText.SettingsRearBrakes),
                Edge(UiText.SettingsFrom, BrakeLimit, BrakeStep, TelemetryCatalog.ParameterRearBrakeFrom,
                    settings.RearBrakeFrom, plugin, change, (target, value) => target.RearBrakeFrom = value, current => current.RearBrakeFrom),
                Edge(UiText.SettingsTo, BrakeLimit, BrakeStep, TelemetryCatalog.ParameterRearBrakeTo,
                    settings.RearBrakeTo, plugin, change, (target, value) => target.RearBrakeTo = value, current => current.RearBrakeTo),
                PageParts.Caption(UiText.SettingsGuideHint));
            section.Expandable = true;
            section.IsExpanded = false;
            return section;
        }

        private static TitledSlider Edge(string title, double limit, double step, double reset, double value,
            PitrigPlugin plugin, Action<Action<PluginSettings>> change, Action<PluginSettings, double> write,
            Func<PluginSettings, double> read)
        {
            var slider = SettingsTab.Slider(title, 0, limit, step, "0", reset, value);
            PageParts.Watch(slider, TitledSlider.ValueProperty, () =>
            {
                var chosen = Math.Round(slider.Value);
                if (chosen != read(plugin.Settings)) change(settings => write(settings, chosen));
            });
            return slider;
        }
    }
}
