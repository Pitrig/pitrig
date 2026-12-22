using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Net;
using System.Windows;
using System.Windows.Controls;
using SimHub.Plugins.Styles;

namespace Pitrig.SimHub
{
    internal sealed class StatusTab
    {
        private readonly PitrigPlugin plugin;
        private readonly SHToggleCheckbox enabled = new SHToggleCheckbox();
        private readonly StatusPanel boards = new StatusPanel(new StackPanel());
        private readonly UpdateLines updateLines = new UpdateLines();
        private readonly StatusPanel updates = new StatusPanel(new StackPanel());
        private readonly StatusPanel configurator = new StatusPanel(new StackPanel());
        private readonly TextBlock shifts = new TextBlock { TextWrapping = TextWrapping.Wrap };
        private readonly Action showPort;
        private readonly UIElement updateSection;
        private string configuratorLabel;

        public StatusTab(PitrigPlugin plugin, Action<Action<PluginSettings>> change, Action showPort, Action report)
        {
            this.plugin = plugin;
            this.showPort = showPort;
            enabled.IsChecked = plugin.Settings.Enabled;
            enabled.Click += (sender, arguments) => change(settings => settings.Enabled = enabled.IsChecked == true);
            updateSection = PageParts.Section(UiText.StatusUpdates, updates.Host);
            var reportButton = new SHButtonSecondary
            {
                Content = UiText.ReportTitle,
                HorizontalAlignment = HorizontalAlignment.Left,
                Margin = PageParts.BlockMargin
            };
            reportButton.Click += (sender, arguments) => report();
            Content = PageParts.Stack(AdaptivePanel.Columns(
                PageParts.Stack(
                    updateSection,
                    PageParts.Section(UiText.StatusTelemetry,
                        AdaptivePanel.Row(
                            SettingRows.Label(UiText.StatusSendTelemetry, PageParts.Caption(UiText.StatusSwitchOffHint)),
                            enabled)),
                    PageParts.Section(UiText.StatusBoards, boards.Host)),
                PageParts.Stack(
                    PageParts.Section(UiText.StatusConfigurator, configurator.Host),
                    PageParts.Section(UiText.StatusCurrentCar,
                        AdaptivePanel.Row(SettingRows.Label(UiText.StatusShiftPoints), shifts)))),
                reportButton);
        }

        public UIElement Content { get; }

        public void Show()
        {
            var hub = plugin.Hub;
            var on = plugin.Settings.Enabled;
            var waiting = updateLines.Plugin(hub);
            updates.Show(waiting);
            updateSection.Visibility = waiting.Count > 0 ? Visibility.Visible : Visibility.Collapsed;
            boards.Show(on ? BoardLines(hub) : SwitchedOff("boards", UiText.StatusLeavesPortsAlone));
            configurator.Show(on ? ConfiguratorLines(hub) : SwitchedOff("configurator", null));
            shifts.Text = hub.ShiftSource;
        }

        private static List<StatusLine> SwitchedOff(string key, string detail)
        {
            return new List<StatusLine> { new StatusLine(key, Tone.Idle, UiText.StatusSwitchedOff, detail) };
        }

        private List<StatusLine> BoardLines(PluginHub hub)
        {
            var described = hub.Boards.Describe();
            var busy = hub.Boards.BusyPorts();
            var held = hub.Link.HeldPorts();
            var silent = hub.Boards.SilentPorts().Where(item =>
                !busy.Concat(held).Any(port => Same(port, item.Port))).ToList();
            var unknown = hub.Boards.UnknownPorts();
            var lines = new List<StatusLine>();
            foreach (var board in described)
            {
                var waiting = board.State == BoardState.Connecting || board.State == BoardState.Silent ||
                              board.State == BoardState.Lost;
                if (waiting && unknown.Any(item => Same(item.Port, board.Port))) continue;
                if (waiting && (silent.Any(item => Same(item.Port, board.Port)) || busy.Any(port => Same(port, board.Port)))) continue;
                lines.Add(Describe(board, hub.RunningGame));
                var update = updateLines.Board(hub, board);
                if (update != null) lines.Add(update);
            }
            var fed = new HashSet<string>(described.Select(board => board.Port), StringComparer.OrdinalIgnoreCase);
            lines.AddRange(held.Where(port => !fed.Contains(port)).Select(port =>
                new StatusLine(port, Tone.Elsewhere, port, UiText.StatusInConfigurator)));
            lines.AddRange(busy.Select(port => new StatusLine(port, Tone.Problem, port, UiText.StatusPortBusy)));
            lines.AddRange(silent.Select(item => Silent(hub, item)));
            if (lines.Count == 0) lines.Add(new StatusLine("none", Tone.Idle, UiText.StatusNoBoard, UiText.StatusNoBoardHint));
            lines.AddRange(unknown.Select(item => Unknown(hub, item)));
            return lines;
        }

        private static bool Same(string left, string right)
        {
            return string.Equals(left, right, StringComparison.OrdinalIgnoreCase);
        }

        private static StatusLine Silent(PluginHub hub, SilentStatus item)
        {
            var detail = item.Trying ? UiText.StatusTrying
                : item.RetrySeconds < 0 ? UiText.StatusUnplug
                : UiText.StatusRetryIn(item.RetrySeconds);
            return new StatusLine(item.Port, Tone.Problem, UiText.StatusSilent(item.Port), detail, UiText.StatusTryNow,
                () => hub.Boards.TryNow(item.Port));
        }

        private static StatusLine Unknown(PluginHub hub, UnknownPort item)
        {
            if (item.Checking) return new StatusLine(item.Port, Tone.Waiting, UiText.StatusUnknownPort(item.Port), UiText.StatusTrying);
            var detail = item.Occupied ? UiText.StatusUnknownPortBusy : item.Foreign ? UiText.StatusForeignPort : UiText.StatusUnknownPortHint;
            return new StatusLine(item.Port, Tone.Idle, UiText.StatusUnknownPort(item.Port), detail, UiText.StatusCheckPort,
                () => hub.Boards.TryNow(item.Port));
        }

        private StatusLine Describe(BoardStatus board, string game)
        {
            var name = board.Board.Length == 0 ? board.Port : board.Board + " · " + board.Port;
            switch (board.State)
            {
                case BoardState.Streaming:
                    var speed = (board.BytesPerSecond / 1000).ToString("0.0", CultureInfo.InvariantCulture);
                    var work = game == null
                        ? UiText.StatusReady
                        : UiText.StatusPlaying(game: game, values: board.Fields, speed: speed);
                    return new StatusLine(board.Port, Tone.Good, name, UiText.StatusConnectedFirmware(board.Firmware) + "\n" + work);
                case BoardState.SafeMode:
                    return new StatusLine(board.Port, Tone.Problem, name, UiText.StatusSafeMode, ConfiguratorLabel(), OpenConfigurator);
                default:
                    return new StatusLine(board.Port, Tone.Waiting, name, UiText.StatusConnecting);
            }
        }

        private List<StatusLine> ConfiguratorLines(PluginHub hub)
        {
            var link = hub.Link;
            var target = link.Target;
            StatusLine line;
            if (hub.Error != null && hub.PortInUse)
                line = new StatusLine("configurator", Tone.Problem, UiText.StatusPortUsed(plugin.Settings.Port),
                    UiText.StatusPortUsedHint, UiText.StatusChangePort, showPort);
            else if (hub.Error != null)
                line = new StatusLine("configurator", Tone.Problem, UiText.StatusNotListening, UiText.StatusNotListeningFor(hub.Error));
            else if (!link.IsOpen) line = new StatusLine("configurator", Tone.Problem, UiText.StatusNotListening, UiText.StatusCannotReach);
            else if (target.Length == 0)
                line = new StatusLine("configurator", Tone.Idle, UiText.StatusNotConnected, UiText.StatusOpenToChange,
                    ConfiguratorLabel(), OpenConfigurator);
            else line = new StatusLine("configurator", Tone.Good, UiText.StatusConnected, Sending(target, link.FieldCount));
            return new List<StatusLine> { line };
        }

        private string ConfiguratorLabel()
        {
            return configuratorLabel ?? (configuratorLabel = ConfiguratorApp.Find() == null
                ? UiText.PartsGetConfigurator
                : UiText.PartsOpenConfigurator);
        }

        private static void OpenConfigurator()
        {
            ConfiguratorApp.Open(ConfiguratorApp.Find());
        }

        private static string Sending(string target, int fields)
        {
            var colon = target.LastIndexOf(':');
            var local = colon > 0 && IPAddress.TryParse(target.Substring(0, colon), out var address) &&
                        IPAddress.IsLoopback(address);
            var host = local || colon <= 0 ? null : target.Substring(0, colon);
            if (fields == 0) return host == null ? UiText.StatusNothingToSend : UiText.StatusNothingToSendTo(host);
            return host == null ? UiText.StatusSending(fields) : UiText.StatusSendingTo(count: fields, host: host);
        }
    }
}
