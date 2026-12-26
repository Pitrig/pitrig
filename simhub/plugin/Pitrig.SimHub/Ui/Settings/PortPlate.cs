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

namespace Pitrig.SimHub
{
    internal sealed class PortPlate
    {
        private const int MinimumPort = 1024;
        private const int MaximumPort = 65535;
        private const double PortWidth = 82;

        private readonly PitrigPlugin plugin;
        private readonly Action<Action<PluginSettings>> change;
        private readonly TextBox port = NumberField.Entry(PortWidth);
        private readonly TextBlock problem = NumberRow.Problem();
        private readonly TextBlock addresses = PageParts.Caption(string.Empty);

        public PortPlate(PitrigPlugin plugin, Action<Action<PluginSettings>> change)
        {
            this.plugin = plugin;
            this.change = change;
            port.Text = plugin.Settings.Port.ToString(CultureInfo.InvariantCulture);
            port.KeyDown += (sender, arguments) =>
            {
                if (arguments.Key == Key.Enter) ChangePort();
            };
            port.LostKeyboardFocus += (sender, arguments) => ChangePort();
            addresses.Loaded += (sender, arguments) => addresses.Text = UiText.SettingsThisMachine(LocalAddresses());
            problem.Text = UiText.SettingsLimits(minimum: MinimumPort, maximum: MaximumPort);
            problem.Visibility = Visibility.Collapsed;
            port.ToolTip = problem.Text;
            Root = new Plate(AdaptivePanel.WideRow(
                PageParts.Label(UiText.SettingsListenPort, PageParts.Caption(UiText.SettingsListenPortHint), addresses, problem), port));
        }

        public FrameworkElement Root { get; }

        public void Reveal()
        {
            port.Dispatcher.BeginInvoke(DispatcherPriority.Loaded, new Action(() =>
            {
                port.BringIntoView();
                port.Focus();
                port.SelectAll();
            }));
        }

        private void ChangePort()
        {
            var valid = int.TryParse(port.Text.Trim(), NumberStyles.Integer, CultureInfo.InvariantCulture, out var number) &&
                        number >= MinimumPort && number <= MaximumPort;
            problem.Visibility = valid ? Visibility.Collapsed : Visibility.Visible;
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
