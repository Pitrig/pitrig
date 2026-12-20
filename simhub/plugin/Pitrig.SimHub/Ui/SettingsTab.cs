using System;
using System.Globalization;
using System.Linq;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Threading;
using SimHub.Plugins.Styles;

namespace Pitrig.SimHub
{
    internal sealed class SettingsTab
    {
        private static readonly NumberLimits Margin = new NumberLimits(TelemetryCatalog.ParameterFuelMarginMinimum,
            TelemetryCatalog.ParameterFuelMarginMaximum, 0.1, 1);
        private static readonly NumberLimits MarginLaps = new NumberLimits(TelemetryCatalog.ParameterFuelMarginLapsMinimum,
            TelemetryCatalog.ParameterFuelMarginLapsMaximum, 0.1, 1);
        private static readonly NumberLimits AverageLaps = new NumberLimits(TelemetryCatalog.ParameterAverageLapsMinimum,
            TelemetryCatalog.ParameterAverageLapsMaximum, 1);

        private const int MinimumPort = 1024;
        private const int MaximumPort = 65535;
        private const double PortWidth = 120;

        private readonly PitrigPlugin plugin;
        private readonly Action<Action<PluginSettings>> change;
        private readonly LovelySettings lovely;
        private readonly TextBox port = new TextBox { Width = PortWidth, HorizontalAlignment = HorizontalAlignment.Left };
        private readonly TextBlock portLimits = PageParts.Caption(UiText.SettingsLimits(minimum: MinimumPort, maximum: MaximumPort));
        private readonly SHSection advanced;
        private readonly TextBlock addresses = PageParts.Caption(string.Empty);

        public SettingsTab(PitrigPlugin plugin, Action<Action<PluginSettings>> change)
        {
            this.plugin = plugin;
            this.change = change;
            lovely = new LovelySettings(plugin, change);
            port.Text = plugin.Settings.Port.ToString(CultureInfo.InvariantCulture);
            port.KeyDown += (sender, arguments) =>
            {
                if (arguments.Key == Key.Enter) ChangePort();
            };
            port.LostFocus += (sender, arguments) => ChangePort();
            advanced = PageParts.Section(UiText.SettingsAdvanced,
                AdaptivePanel.Row(
                    SettingRows.Label(UiText.SettingsListenPort, PageParts.Caption(UiText.SettingsListenPortHint), addresses),
                    PageParts.Stack(port, portLimits)));
            advanced.Expandable = true;
            advanced.IsExpanded = false;
            var rows = new SettingRows(plugin, change);
            Content = AdaptivePanel.Columns(
                PageParts.Stack(
                    lovely.Section,
                    PageParts.Section(UiText.SettingsFuel,
                        rows.Number(UiText.SettingsFuelMargin, UiText.SettingsFuelHint, Margin,
                            TelemetryCatalog.ParameterFuelMargin, settings => settings.FuelMargin,
                            (settings, value) => settings.FuelMargin = value),
                        rows.Number(UiText.SettingsFuelMarginLaps, UiText.SettingsFuelLapsHint, MarginLaps,
                            TelemetryCatalog.ParameterFuelMarginLaps, settings => settings.FuelMarginLaps,
                            (settings, value) => settings.FuelMarginLaps = value)),
                    PageParts.Section(UiText.SettingsAverages,
                        rows.Number(UiText.SettingsAverageLaps, UiText.SettingsAveragesHint, AverageLaps,
                            TelemetryCatalog.ParameterAverageLaps, settings => settings.AverageLaps,
                            (settings, value) => settings.AverageLaps = (int)value))),
                PageParts.Stack(TemperatureSettings.Section(rows), advanced));
            addresses.Loaded += (sender, arguments) => addresses.Text = UiText.SettingsThisMachine(LocalAddresses());
        }

        public UIElement Content { get; }

        public void RevealPort()
        {
            advanced.IsExpanded = true;
            port.Dispatcher.BeginInvoke(DispatcherPriority.Loaded, new Action(() =>
            {
                port.BringIntoView();
                port.Focus();
                port.SelectAll();
            }));
        }

        public void Show()
        {
            lovely.Show();
        }

        private void ChangePort()
        {
            var valid = int.TryParse(port.Text.Trim(), NumberStyles.Integer, CultureInfo.InvariantCulture, out var number) &&
                        number >= MinimumPort && number <= MaximumPort;
            NumberField.Flag(portLimits, !valid);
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
