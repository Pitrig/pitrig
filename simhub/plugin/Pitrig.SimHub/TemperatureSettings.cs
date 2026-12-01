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
                Point(UiText.SettingsCold, TyreLimit, TyreStep, TelemetryCatalog.ParameterDryTyreCold,
                    settings.DryTyreCold, plugin, change, (target, value) => target.DryTyreCold = value, current => current.DryTyreCold),
                Point(UiText.SettingsBest, TyreLimit, TyreStep, TelemetryCatalog.ParameterDryTyreBest,
                    settings.DryTyreBest, plugin, change, (target, value) => target.DryTyreBest = value, current => current.DryTyreBest),
                Point(UiText.SettingsHot, TyreLimit, TyreStep, TelemetryCatalog.ParameterDryTyreHot,
                    settings.DryTyreHot, plugin, change, (target, value) => target.DryTyreHot = value, current => current.DryTyreHot),
                PageParts.Caption(UiText.SettingsDryTyresHint),
                PageParts.Text(UiText.SettingsWetTyres),
                Point(UiText.SettingsCold, TyreLimit, TyreStep, TelemetryCatalog.ParameterWetTyreCold,
                    settings.WetTyreCold, plugin, change, (target, value) => target.WetTyreCold = value, current => current.WetTyreCold),
                Point(UiText.SettingsBest, TyreLimit, TyreStep, TelemetryCatalog.ParameterWetTyreBest,
                    settings.WetTyreBest, plugin, change, (target, value) => target.WetTyreBest = value, current => current.WetTyreBest),
                Point(UiText.SettingsHot, TyreLimit, TyreStep, TelemetryCatalog.ParameterWetTyreHot,
                    settings.WetTyreHot, plugin, change, (target, value) => target.WetTyreHot = value, current => current.WetTyreHot),
                PageParts.Text(UiText.SettingsBrakes),
                Point(UiText.SettingsCold, BrakeLimit, BrakeStep, TelemetryCatalog.ParameterBrakeCold,
                    settings.BrakeCold, plugin, change, (target, value) => target.BrakeCold = value, current => current.BrakeCold),
                Point(UiText.SettingsBest, BrakeLimit, BrakeStep, TelemetryCatalog.ParameterBrakeBest,
                    settings.BrakeBest, plugin, change, (target, value) => target.BrakeBest = value, current => current.BrakeBest),
                Point(UiText.SettingsHot, BrakeLimit, BrakeStep, TelemetryCatalog.ParameterBrakeHot,
                    settings.BrakeHot, plugin, change, (target, value) => target.BrakeHot = value, current => current.BrakeHot),
                PageParts.Caption(UiText.SettingsGuideHint));
            section.Expandable = true;
            section.IsExpanded = false;
            return section;
        }

        private static TitledSlider Point(string title, double limit, double step, double reset, double value,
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
