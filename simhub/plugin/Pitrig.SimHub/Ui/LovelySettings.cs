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
        private const int PitrigFirst = 0;
        private const int LovelyFirst = 1;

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
        private readonly ComboBox primary = new ComboBox
        {
            ItemsSource = new[] { UiText.SettingsLovelyPrimaryPitrig, UiText.SettingsLovelyPrimaryLovely },
            MinWidth = 160,
            HorizontalAlignment = HorizontalAlignment.Left
        };
        private readonly StackPanel choice;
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
            choice = PageParts.Stack(PageParts.Caption(UiText.SettingsLovelyPrimary), primary);
            primary.SelectionChanged += (sender, arguments) =>
            {
                var lovelyFirst = primary.SelectedIndex == LovelyFirst;
                if (primary.SelectedIndex >= 0 && lovelyFirst != plugin.Settings.TeamLinq)
                {
                    change(settings => settings.TeamLinq = lovelyFirst);
                }
            };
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
                PageParts.Stack(choice, install)));
            Show();
        }

        public UIElement Section { get; }

        public void Show()
        {
            var installed = LovelyPlugin.Installed;
            choice.Visibility = installed ? Visibility.Visible : Visibility.Collapsed;
            install.Visibility = installed ? Visibility.Collapsed : Visibility.Visible;
            var chosen = plugin.Settings.TeamLinq;
            var index = chosen ? LovelyFirst : PitrigFirst;
            if (primary.SelectedIndex != index) primary.SelectedIndex = index;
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
            else if (!Positive(manager, GameRunning))
            {
                text = chosen ? UiText.SettingsLovelyIdleLovely : UiText.SettingsLovelyIdlePitrig;
            }
            else if (Values.Any(value => Positive(manager, value)))
            {
                tone = Tone.Good;
                text = chosen ? UiText.SettingsLovelyWorkingLovely : UiText.SettingsLovelyWorkingPitrig;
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
