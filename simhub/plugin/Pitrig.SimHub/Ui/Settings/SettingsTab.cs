using System;
using System.Linq;
using System.Windows;

namespace Pitrig.SimHub
{
    internal sealed class SettingsTab
    {
        private const double FuelStep = 0.1;
        private const double NarrowestSource = 660;
        private const double PortWidth = 420;

        private static readonly NumberSetting Fuel = new NumberSetting
        {
            Title = UiText.SettingsFuelMargin,
            Hint = UiText.SettingsFuelHint,
            Limits = new NumberLimits(TelemetryCatalog.ParameterFuelMarginMinimum, TelemetryCatalog.ParameterFuelMarginMaximum, FuelStep, 1),
            Initial = TelemetryCatalog.ParameterFuelMargin,
            Read = settings => settings.FuelMargin,
            Write = (settings, value) => settings.FuelMargin = value
        };

        private static readonly NumberSetting Laps = new NumberSetting
        {
            Title = UiText.SettingsFuelMarginLaps,
            Hint = UiText.SettingsFuelLapsHint,
            Limits = new NumberLimits(TelemetryCatalog.ParameterFuelMarginLapsMinimum,
                TelemetryCatalog.ParameterFuelMarginLapsMaximum, FuelStep, 1),
            Initial = TelemetryCatalog.ParameterFuelMarginLaps,
            Read = settings => settings.FuelMarginLaps,
            Write = (settings, value) => settings.FuelMarginLaps = value
        };

        private static readonly NumberSetting Averages = new NumberSetting
        {
            Title = UiText.SettingsAverageLaps,
            Hint = UiText.SettingsAveragesHint,
            Limits = new NumberLimits(TelemetryCatalog.ParameterAverageLapsMinimum, TelemetryCatalog.ParameterAverageLapsMaximum, 1),
            Initial = TelemetryCatalog.ParameterAverageLaps,
            Read = settings => settings.AverageLaps,
            Write = (settings, value) => settings.AverageLaps = (int)value
        };

        private readonly SourcePlate source;
        private readonly PortPlate port;

        public SettingsTab(PitrigPlugin plugin, Action<Action<PluginSettings>> change)
        {
            source = new SourcePlate(plugin, change);
            port = new PortPlate(plugin, change);
            var fuel = new Plate(PageParts.Stack(PageParts.Titled(Icons.Drop, UiText.SettingsFuel),
                new NumberRow(plugin, change, Fuel).Root, new NumberRow(plugin, change, Laps).Root));
            var averages = new Plate(PageParts.Stack(PageParts.Titled(Icons.Lap, UiText.SettingsAverages),
                new NumberRow(plugin, change, Averages).Root));
            Content = PageParts.Page(
                PageParts.Caption(UiText.SettingsTemperaturesHint + " " + UiText.SettingsGuideHint),
                new CarPanel(HeatCards.Tyres(plugin, change).Append(fuel).ToArray(), HeatCards.Brakes(plugin, change).Append(averages).ToArray()),
                new SplitPanel(source.Root, NarrowestSource, port.Root, PortWidth));
        }

        public UIElement Content { get; }

        public void RevealPort()
        {
            port.Reveal();
        }

        public void Show()
        {
            source.Show();
        }
    }
}
