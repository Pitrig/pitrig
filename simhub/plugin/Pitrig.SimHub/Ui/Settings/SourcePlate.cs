using System;
using System.Globalization;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using SimHub.Plugins;
using SimHub.Plugins.Styles;

namespace Pitrig.SimHub
{
    internal sealed class SourcePlate
    {
        private const string GameRunning = "DataCorePlugin.GameRunning";
        private const string Registered = "LovelyPlugin.TeamLINQ.Held.Tyres";
        private const double ArrowSize = 20;
        private const double SwapSize = 16;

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
        private readonly StateLine state = new StateLine();
        private readonly SourceChip first = new SourceChip("1");
        private readonly SourceChip second = new SourceChip("2");
        private readonly UIElement order;
        private readonly SHButtonSecondary install = new SHButtonSecondary
        {
            Content = UiText.SettingsLovelyInstall,
            ToolTip = LovelyPlugin.Website,
            VerticalAlignment = VerticalAlignment.Center
        };

        public SourcePlate(PitrigPlugin plugin, Action<Action<PluginSettings>> change)
        {
            this.plugin = plugin;
            var swap = new SHButtonSecondary
            {
                Content = NumberRow.Line(Icons.Of(Icons.Swap, SwapSize), new TextBlock { Text = UiText.SettingsSwap }),
                VerticalAlignment = VerticalAlignment.Center
            };
            swap.Click += (sender, arguments) => change(settings => settings.TeamLinq = !settings.TeamLinq);
            install.Click += (sender, arguments) => ConfiguratorApp.Start(LovelyPlugin.Website);
            order = NumberRow.Line(first.Root, Icons.Of(Icons.Right, ArrowSize), second.Root, swap);
            Root = new Plate(AdaptivePanel.WideRow(
                PageParts.Label(UiText.SettingsDataSource, PageParts.Caption(UiText.SettingsLovelyHint), state),
                PageParts.Stack(order, install)));
            Show();
        }

        public FrameworkElement Root { get; }

        public void Show()
        {
            var installed = LovelyPlugin.Installed;
            order.Visibility = installed ? Visibility.Visible : Visibility.Collapsed;
            install.Visibility = installed ? Visibility.Collapsed : Visibility.Visible;
            var chosen = plugin.Settings.TeamLinq;
            first.Show(chosen);
            second.Show(!chosen);
            Describe(installed, chosen, out var tone, out var text);
            state.Show(tone, text);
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
