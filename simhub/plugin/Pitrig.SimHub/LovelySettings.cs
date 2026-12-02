using System;
using System.Globalization;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Shapes;
using SimHub.Plugins;
using SimHub.Plugins.Styles;

namespace Pitrig.SimHub
{
    internal sealed class LovelySettings
    {
        private const string GameRunning = "DataCorePlugin.GameRunning";
        private const string Registered = "LovelyPlugin.TeamLINQ.Held.Tyres";

        private static readonly string[] Values =
        {
            "LovelyPlugin.TeamLINQ.Fuel.Average5",
            "LovelyPlugin.TeamLINQ.Fuel.PerLap",
            "LovelyPlugin.TeamLINQ.Tyres.PressureFL",
            "LovelyPlugin.TeamLINQ.Tyres.TempFL",
            "LovelyPlugin.TeamLINQ.LapTime.EstimatedSessionBestBased",
            "LovelyPlugin.TeamLINQ.LapTime.EstimatedAllTimeBestBased"
        };

        private readonly PitrigPlugin plugin;
        private readonly SHToggleCheckbox use = new SHToggleCheckbox { Content = UiText.SettingsLovelyUse };
        private readonly SHButtonSecondary install = new SHButtonSecondary
        {
            Content = UiText.SettingsLovelyInstall,
            ToolTip = LovelyPlugin.Website
        };
        private readonly Ellipse dot = PageParts.Dot();
        private readonly TextBlock state = PageParts.Text(string.Empty);

        public LovelySettings(PitrigPlugin plugin, Action<Action<PluginSettings>> change)
        {
            this.plugin = plugin;
            use.Click += (sender, arguments) => change(settings => settings.TeamLinq = use.IsChecked == true);
            install.Click += (sender, arguments) => ConfiguratorApp.Start(LovelyPlugin.Website);
            var status = new Grid();
            status.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
            status.ColumnDefinitions.Add(new ColumnDefinition());
            dot.Margin = new Thickness(0, PageParts.RowMargin.Top + 4, 8, 0);
            Grid.SetColumn(state, 1);
            status.Children.Add(dot);
            status.Children.Add(state);
            Section = PageParts.Section(UiText.SettingsDataSource, AdaptivePanel.Row(
                SettingRows.Label(UiText.SettingsLovely, PageParts.Caption(UiText.SettingsLovelyHint), status),
                PageParts.Stack(use, install)));
            Show();
        }

        public UIElement Section { get; }

        public void Show()
        {
            var installed = LovelyPlugin.Installed;
            use.Visibility = installed ? Visibility.Visible : Visibility.Collapsed;
            install.Visibility = installed ? Visibility.Collapsed : Visibility.Visible;
            var chosen = plugin.Settings.TeamLinq;
            if (use.IsChecked != chosen) use.IsChecked = chosen;
            Describe(installed, chosen, out var tone, out var text);
            dot.Fill = PageParts.ToneBrush(tone);
            if (state.Text != text) state.Text = text;
        }

        private void Describe(bool installed, bool chosen, out Tone tone, out string text)
        {
            var manager = plugin.PluginManager;
            tone = Tone.Idle;
            if (!installed)
            {
                text = UiText.SettingsLovelyMissing;
            }
            else if (manager?.GetPropertyValue(Registered) == null)
            {
                tone = chosen ? Tone.Waiting : Tone.Idle;
                text = UiText.SettingsLovelyDisabled;
            }
            else if (!chosen)
            {
                text = UiText.SettingsLovelyOff;
            }
            else if (!Positive(manager, GameRunning))
            {
                text = UiText.SettingsLovelyIdle;
            }
            else if (Values.Any(value => Positive(manager, value)))
            {
                tone = Tone.Good;
                text = UiText.SettingsLovelyWorking;
            }
            else
            {
                tone = Tone.Waiting;
                text = UiText.SettingsLovelyEmpty;
            }
        }

        private static bool Positive(PluginManager manager, string name)
        {
            var raw = manager.GetPropertyValue(name);
            if (raw is TimeSpan span) return span > TimeSpan.Zero;
            if (raw is bool flag) return flag;
            return double.TryParse(Convert.ToString(raw, CultureInfo.InvariantCulture), NumberStyles.Float,
                CultureInfo.InvariantCulture, out var number) && number > 0;
        }
    }
}
