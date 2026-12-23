using System;
using System.Windows;

namespace Pitrig.SimHub
{
    internal static class HeatCards
    {
        private const double TyreStep = 1;
        private const double BrakeStep = 10;

        private static readonly HeatSetting DryTyres = new HeatSetting
        {
            Icon = Icons.Tyre,
            Title = UiText.SettingsDryTyres,
            Limits = new NumberLimits(TelemetryCatalog.ParameterDryTyreFromMinimum, TelemetryCatalog.ParameterDryTyreToMaximum, TyreStep),
            From = TelemetryCatalog.ParameterDryTyreFrom,
            To = TelemetryCatalog.ParameterDryTyreTo,
            ReadFrom = settings => settings.DryTyreFrom,
            ReadTo = settings => settings.DryTyreTo,
            Write = (settings, from, to) =>
            {
                settings.DryTyreFrom = from;
                settings.DryTyreTo = to;
            }
        };

        private static readonly HeatSetting WetTyres = new HeatSetting
        {
            Icon = Icons.Rain,
            Title = UiText.SettingsWetTyres,
            Limits = new NumberLimits(TelemetryCatalog.ParameterWetTyreFromMinimum, TelemetryCatalog.ParameterWetTyreToMaximum, TyreStep),
            From = TelemetryCatalog.ParameterWetTyreFrom,
            To = TelemetryCatalog.ParameterWetTyreTo,
            ReadFrom = settings => settings.WetTyreFrom,
            ReadTo = settings => settings.WetTyreTo,
            Write = (settings, from, to) =>
            {
                settings.WetTyreFrom = from;
                settings.WetTyreTo = to;
            }
        };

        private static readonly HeatSetting FrontBrakes = new HeatSetting
        {
            Icon = Icons.Disc,
            Title = UiText.SettingsFrontBrakes,
            Limits = new NumberLimits(TelemetryCatalog.ParameterFrontBrakeFromMinimum, TelemetryCatalog.ParameterFrontBrakeToMaximum, BrakeStep),
            From = TelemetryCatalog.ParameterFrontBrakeFrom,
            To = TelemetryCatalog.ParameterFrontBrakeTo,
            ReadFrom = settings => settings.FrontBrakeFrom,
            ReadTo = settings => settings.FrontBrakeTo,
            Write = (settings, from, to) =>
            {
                settings.FrontBrakeFrom = from;
                settings.FrontBrakeTo = to;
            }
        };

        private static readonly HeatSetting RearBrakes = new HeatSetting
        {
            Icon = Icons.Disc,
            Title = UiText.SettingsRearBrakes,
            Limits = new NumberLimits(TelemetryCatalog.ParameterRearBrakeFromMinimum, TelemetryCatalog.ParameterRearBrakeToMaximum, BrakeStep),
            From = TelemetryCatalog.ParameterRearBrakeFrom,
            To = TelemetryCatalog.ParameterRearBrakeTo,
            ReadFrom = settings => settings.RearBrakeFrom,
            ReadTo = settings => settings.RearBrakeTo,
            Write = (settings, from, to) =>
            {
                settings.RearBrakeFrom = from;
                settings.RearBrakeTo = to;
            }
        };

        public static UIElement[] Tyres(PitrigPlugin plugin, Action<Action<PluginSettings>> change)
        {
            return new UIElement[] { new HeatCard(plugin, change, DryTyres).Root, new HeatCard(plugin, change, WetTyres).Root };
        }

        public static UIElement[] Brakes(PitrigPlugin plugin, Action<Action<PluginSettings>> change)
        {
            return new UIElement[] { new HeatCard(plugin, change, FrontBrakes).Root, new HeatCard(plugin, change, RearBrakes).Root };
        }
    }
}
