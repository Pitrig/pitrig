using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Net;

namespace Pitrig.SimHub
{
    internal sealed class StatusReader
    {
        private const string Head = "head";
        private const string Configurator = "configurator";

        private readonly PitrigPlugin plugin;
        private readonly Action showPort;
        private readonly UpdateLines updates = new UpdateLines();
        private readonly BoardReader boards;
        private string configuratorLabel;

        public StatusReader(PitrigPlugin plugin, Action showPort)
        {
            this.plugin = plugin;
            this.showPort = showPort;
            boards = new BoardReader(updates, ConfiguratorLabel);
        }

        public static void OpenConfigurator()
        {
            ConfiguratorApp.Open(ConfiguratorApp.Find());
        }

        public StatusView Read()
        {
            var hub = plugin.Hub;
            var on = plugin.Settings.Enabled;
            var game = on ? hub.RunningGame : null;
            var lit = game == null ? 0 : LightsArt.LitAt(hub.ShiftProgress);
            var shown = on ? boards.Read(hub, lit) : BoardReader.SwitchedOff();
            var notices = updates.Plugin(hub);
            var trouble = on ? PortTrouble(hub) : null;
            if (trouble != null) notices.Add(trouble);
            return new StatusView
            {
                Head = on ? Summary(shown, game != null) : Line(Tone.Idle, UiText.StatusSwitchedOff, UiText.StatusLeavesPortsAlone),
                Notices = notices,
                Game = game == null ? UiText.StatusNoGame : GameNames.Full(game),
                Playing = game != null,
                Rate = game == null ? null : hub.UpdatesPerSecond.ToString(CultureInfo.InvariantCulture),
                Configurator = ConfiguratorLine(hub, on),
                Passing = on && hub.Link.Target.Length > 0 && hub.Link.FieldCount > 0,
                Boards = shown,
                Lit = lit,
                Shifts = game == null ? UiText.ShiftsNoGame : hub.ShiftSource
            };
        }

        private static StatusLine Summary(List<BoardView> boards, bool playing)
        {
            var trouble = boards.FirstOrDefault(board => board.Tone == Tone.Problem);
            if (trouble != null) return Line(Tone.Problem, UiText.StatusTrouble, trouble.Title);
            var working = boards.Count(board => board.Tone == Tone.Good);
            if (working > 1)
            {
                return playing
                    ? Line(Tone.Good, UiText.StatusManyLive, UiText.StatusManyLiveHint)
                    : Line(Tone.Good, UiText.StatusManyReady, UiText.StatusStartGame);
            }
            if (working == 1)
            {
                return playing
                    ? Line(Tone.Good, UiText.StatusOneLive, UiText.StatusOneLiveHint)
                    : Line(Tone.Good, UiText.StatusOneReady, UiText.StatusStartGame);
            }
            var held = boards.FirstOrDefault(board => board.Held);
            if (held != null) return Line(Tone.Elsewhere, UiText.StatusHeld, held.Title);
            var waiting = boards.FirstOrDefault(board => board.Tone == Tone.Waiting);
            return waiting != null
                ? Line(Tone.Waiting, UiText.StatusConnecting, waiting.Port)
                : Line(Tone.Idle, UiText.StatusNoBoard, null);
        }

        private static StatusLine Line(Tone tone, string title, string detail)
        {
            return new StatusLine(Head, tone, title, detail);
        }

        private StatusLine PortTrouble(PluginHub hub)
        {
            if (hub.Error != null && hub.PortInUse)
            {
                return new StatusLine(Configurator, Tone.Problem, UiText.StatusPortUsed(plugin.Settings.Port),
                    UiText.StatusPortUsedHint, UiText.StatusChangePort, showPort);
            }
            return hub.Error == null
                ? null
                : new StatusLine(Configurator, Tone.Problem, UiText.StatusNotListeningFor(hub.Error), UiText.StatusCannotReach);
        }

        private StatusLine ConfiguratorLine(PluginHub hub, bool on)
        {
            var link = hub.Link;
            var state = !on ? UiText.StatusSwitchedOff
                : hub.Error != null || !link.IsOpen ? UiText.StatusNotListening
                : link.Target.Length == 0 ? UiText.StatusNotConnected
                : Sending(link.Target, link.FieldCount);
            var tone = !on ? Tone.Idle
                : hub.Error != null || !link.IsOpen ? Tone.Problem
                : link.Target.Length == 0 ? Tone.Idle
                : Tone.Elsewhere;
            return new StatusLine(Configurator, tone, state, null, ConfiguratorLabel(), OpenConfigurator);
        }

        private string ConfiguratorLabel()
        {
            return configuratorLabel ?? (configuratorLabel = ConfiguratorApp.Find() == null
                ? UiText.PartsGetConfigurator
                : UiText.PartsOpenConfigurator);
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
