using System;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;

namespace Pitrig.SimHub
{
    internal sealed class HeatSetting
    {
        public Geometry Icon { get; set; }

        public string Title { get; set; }

        public NumberLimits Limits { get; set; }

        public double From { get; set; }

        public double To { get; set; }

        public Func<PluginSettings, double> ReadFrom { get; set; }

        public Func<PluginSettings, double> ReadTo { get; set; }

        public Action<PluginSettings, double, double> Write { get; set; }
    }

    internal sealed class HeatCard
    {
        private const string Degrees = "°C";
        private const double NarrowestTitle = 130;

        private readonly PitrigPlugin plugin;
        private readonly Action<Action<PluginSettings>> change;
        private readonly HeatSetting setting;
        private readonly NumberField from;
        private readonly NumberField to;
        private readonly HeatBand band;
        private readonly Button restore;
        private readonly TextBlock problem = NumberRow.Problem();

        public HeatCard(PitrigPlugin plugin, Action<Action<PluginSettings>> change, HeatSetting setting)
        {
            this.plugin = plugin;
            this.change = change;
            this.setting = setting;
            var limits = setting.Limits;
            from = new NumberField(limits, setting.ReadFrom(plugin.Settings), Update);
            to = new NumberField(limits, setting.ReadTo(plugin.Settings), Update);
            from.ValidityChanged += Update;
            to.ValidityChanged += Update;
            band = new HeatBand(limits) { Margin = new Thickness(0, 7, 0, 1) };
            band.Moved += Follow;
            band.Released += Update;
            restore = NumberRow.Restore(limits.Text(setting.From) + "–" + limits.Text(setting.To), () =>
            {
                Follow(setting.From, setting.To);
                Update();
            });
            Root = new Plate(PageParts.Stack(
                AdaptivePanel.WideRow(PageParts.Titled(setting.Icon, setting.Title),
                    NumberRow.Line(restore, from.Box, Word("–"), to.Box, Word(Degrees)), NarrowestTitle),
                band,
                Ends()));
            Update();
        }

        public FrameworkElement Root { get; }

        private UIElement Ends()
        {
            var ends = new Grid();
            ends.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
            ends.ColumnDefinitions.Add(new ColumnDefinition());
            ends.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
            problem.TextAlignment = TextAlignment.Center;
            var hot = PageParts.Caption(UiText.SettingsHot);
            Grid.SetColumn(problem, 1);
            Grid.SetColumn(hot, 2);
            ends.Children.Add(PageParts.Caption(UiText.SettingsCold));
            ends.Children.Add(problem);
            ends.Children.Add(hot);
            return ends;
        }

        private void Follow(double low, double high)
        {
            from.Show(low);
            to.Show(high);
        }

        private void Update()
        {
            var invalid = from.Invalid || to.Invalid;
            var ordered = from.Value < to.Value;
            problem.Text = invalid ? setting.Limits.Describe() : ordered ? string.Empty : UiText.SettingsWindowProblem;
            NumberRow.Offer(restore, invalid || from.Value != setting.From || to.Value != setting.To);
            if (!ordered) return;
            band.Show(from.Value, to.Value);
            if (from.Value == setting.ReadFrom(plugin.Settings) && to.Value == setting.ReadTo(plugin.Settings)) return;
            change(settings => setting.Write(settings, from.Value, to.Value));
        }

        private static TextBlock Word(string text)
        {
            return new TextBlock { Text = text, VerticalAlignment = VerticalAlignment.Center };
        }
    }
}
