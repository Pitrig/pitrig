using System;
using System.Globalization;
using System.Linq;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using SimHub.Plugins.UI;

namespace Pitrig.SimHub
{
    internal sealed class SettingsTab
    {
        private const double FuelMarginLimit = 10;
        private const double FuelMarginStep = 0.1;
        private const int FuelMarginDecimals = 1;
        private const double MarginLapsLimit = 5;
        private const int MinimumAverageLaps = 1;
        private const int MaximumAverageLaps = 10;
        private const int MinimumPort = 1024;
        private const int MaximumPort = 65535;
        private const double PortWidth = 120;

        private readonly PitrigPlugin plugin;
        private readonly Action<Action<PluginSettings>> change;
        private readonly TitledSlider fuelMargin;
        private readonly TitledSlider marginLaps;
        private readonly TitledSlider averageLaps;
        private readonly CheckBox teamLinq;
        private readonly TextBlock lovelyMissing = PageParts.Caption(string.Empty);
        private readonly TextBox port = new TextBox { Width = PortWidth, HorizontalAlignment = HorizontalAlignment.Left };
        private readonly TextBlock portProblem = PageParts.Text(UiText.SettingsPortRange(minimum: MinimumPort, maximum: MaximumPort));
        private readonly TextBlock addresses = PageParts.Caption(string.Empty);

        public SettingsTab(PitrigPlugin plugin, Action<Action<PluginSettings>> change)
        {
            this.plugin = plugin;
            this.change = change;
            fuelMargin = Slider(UiText.SettingsFuelMargin, -FuelMarginLimit, FuelMarginLimit, FuelMarginStep,
                "0.0", TelemetryCatalog.ParameterFuelMargin, plugin.Settings.FuelMargin);
            marginLaps = Slider(UiText.SettingsFuelMarginLaps, 0, MarginLapsLimit, FuelMarginStep, "0.0",
                TelemetryCatalog.ParameterFuelMarginLaps, plugin.Settings.FuelMarginLaps);
            averageLaps = Slider(UiText.SettingsAverageLaps, MinimumAverageLaps, MaximumAverageLaps, 1, "0",
                TelemetryCatalog.ParameterAverageLaps, plugin.Settings.AverageLaps);
            PageParts.Watch(fuelMargin, TitledSlider.ValueProperty, ChangeFuelMargin);
            PageParts.Watch(marginLaps, TitledSlider.ValueProperty, ChangeMarginLaps);
            PageParts.Watch(averageLaps, TitledSlider.ValueProperty, ChangeAverageLaps);
            teamLinq = new CheckBox { Content = UiText.SettingsTeamLinq, IsChecked = plugin.Settings.TeamLinq, Margin = PageParts.RowMargin };
            teamLinq.Checked += (sender, arguments) => ChangeTeamLinq();
            teamLinq.Unchecked += (sender, arguments) => ChangeTeamLinq();
            var install = new System.Windows.Documents.Hyperlink(new System.Windows.Documents.Run(UiText.SettingsLovelyInstall));
            install.Click += (sender, arguments) => ConfiguratorApp.Start(LovelyPlugin.Website);
            lovelyMissing.Inlines.Add(new System.Windows.Documents.Run(UiText.SettingsLovelyMissing));
            lovelyMissing.Inlines.Add(new System.Windows.Documents.LineBreak());
            lovelyMissing.Inlines.Add(install);
            teamLinq.Loaded += (sender, arguments) => ShowLovelyPlugin();
            port.Text = plugin.Settings.Port.ToString(CultureInfo.InvariantCulture);
            port.KeyDown += (sender, arguments) =>
            {
                if (arguments.Key == Key.Enter) ChangePort();
            };
            port.LostFocus += (sender, arguments) => ChangePort();
            portProblem.Foreground = PageParts.ProblemBrush;
            portProblem.Visibility = Visibility.Collapsed;
            var advanced = PageParts.Section(UiText.SettingsAdvanced,
                PageParts.Text(UiText.SettingsListenPort),
                port,
                portProblem,
                PageParts.Caption(UiText.SettingsListenPortHint),
                addresses);
            advanced.Expandable = true;
            advanced.IsExpanded = false;
            Content = PageParts.Stack(
                PageParts.Section(UiText.SettingsFuel, fuelMargin, PageParts.Caption(UiText.SettingsFuelHint),
                    marginLaps, PageParts.Caption(UiText.SettingsFuelLapsHint)),
                PageParts.Section(UiText.SettingsAverages, averageLaps, PageParts.Caption(UiText.SettingsAveragesHint)),
                TemperatureSettings.Section(plugin, change),
                PageParts.Section(UiText.SettingsDataSource, teamLinq, lovelyMissing, PageParts.Caption(UiText.SettingsTeamLinqHint)),
                advanced);
            addresses.Loaded += (sender, arguments) => addresses.Text = UiText.SettingsThisMachine(LocalAddresses());
        }

        public UIElement Content { get; }

        internal static TitledSlider Slider(string title, double minimum, double maximum, double step, string format,
            double reset, double value)
        {
            return new TitledSlider
            {
                Title = title,
                Minimum = minimum,
                Maximum = maximum,
                Value = value,
                TickFrequency = step,
                InputInterval = step,
                IsSnapToTickEnabled = true,
                StringFormat = format,
                ShowResetButton = true,
                ResetValue = reset,
                Margin = PageParts.RowMargin
            };
        }

        private void ChangeFuelMargin()
        {
            var margin = Math.Round(fuelMargin.Value, FuelMarginDecimals);
            if (margin != plugin.Settings.FuelMargin) change(settings => settings.FuelMargin = margin);
        }

        private void ChangeMarginLaps()
        {
            var laps = Math.Round(marginLaps.Value, FuelMarginDecimals);
            if (laps != plugin.Settings.FuelMarginLaps) change(settings => settings.FuelMarginLaps = laps);
        }

        private void ChangeAverageLaps()
        {
            var laps = (int)Math.Round(averageLaps.Value);
            if (laps != plugin.Settings.AverageLaps) change(settings => settings.AverageLaps = laps);
        }

        private void ShowLovelyPlugin()
        {
            var installed = LovelyPlugin.Installed;
            teamLinq.IsEnabled = installed;
            teamLinq.IsChecked = installed && plugin.Settings.TeamLinq;
            lovelyMissing.Visibility = installed ? Visibility.Collapsed : Visibility.Visible;
        }

        private void ChangeTeamLinq()
        {
            if (!teamLinq.IsEnabled) return;
            var use = teamLinq.IsChecked == true;
            if (use != plugin.Settings.TeamLinq) change(settings => settings.TeamLinq = use);
        }

        private void ChangePort()
        {
            var valid = int.TryParse(port.Text.Trim(), NumberStyles.Integer, CultureInfo.InvariantCulture, out var number) &&
                        number >= MinimumPort && number <= MaximumPort;
            portProblem.Visibility = valid ? Visibility.Collapsed : Visibility.Visible;
            if (valid && number != plugin.Settings.Port) change(settings => settings.Port = number);
        }

        private static string LocalAddresses()
        {
            var found = NetworkInterface.GetAllNetworkInterfaces()
                .Where(adapter => adapter.OperationalStatus == OperationalStatus.Up)
                .SelectMany(adapter => adapter.GetIPProperties().UnicastAddresses)
                .Select(unicast => unicast.Address)
                .Where(address => address.AddressFamily == AddressFamily.InterNetwork &&
                                  !IPAddress.IsLoopback(address))
                .Select(address => address.ToString())
                .Distinct()
                .ToArray();
            return found.Length == 0 ? "127.0.0.1" : string.Join(", ", found);
        }
    }
}
