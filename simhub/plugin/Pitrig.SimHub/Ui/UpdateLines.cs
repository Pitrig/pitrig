using System;
using System.Collections.Generic;

namespace Pitrig.SimHub
{
    internal sealed class UpdateLines
    {
        private string label;

        public List<StatusLine> Plugin(PluginHub hub)
        {
            var lines = new List<StatusLine>();
            var waiting = PluginVersion.Waiting();
            if (waiting != null)
            {
                lines.Add(new StatusLine("restart", Tone.Waiting, UiText.StatusRestartSimHub(waiting),
                    UiText.StatusRestartSimHubHint));
            }
            var newer = hub.Releases.Newer;
            if (newer != null && newer != waiting)
            {
                lines.Add(Offer(hub, "release", UiText.StatusNewRelease(newer), UiText.StatusNewReleaseHint));
            }
            return lines;
        }

        public StatusLine Board(PluginHub hub, BoardStatus board)
        {
            if (board.State != BoardState.Streaming) return null;
            if (FirmwareVersion.IsOlder(board.Firmware))
            {
                return Offer(hub, "old:" + board.Port,
                    UiText.StatusFirmwareOld(firmware: board.Firmware, expected: FirmwareVersion.Expected),
                    UiText.StatusFirmwareOldHint);
            }
            return board.UnreadSettings
                ? Offer(hub, "settings:" + board.Port, UiText.StatusSettingsOld, UiText.StatusSettingsOldHint)
                : null;
        }

        private StatusLine Offer(PluginHub hub, string key, string title, string hint)
        {
            if (hub.Playing) return new StatusLine(key, Tone.Waiting, title, UiText.StatusAfterTheGame);
            return new StatusLine(key, Tone.Waiting, title, hint, Label(), Run);
        }

        private string Label()
        {
            if (label != null) return label;
            label = ConfiguratorApp.Find() != null ? UiText.StatusUpdateEverything : UiText.PartsGetConfigurator;
            return label;
        }

        private static void Run()
        {
            ConfiguratorApp.Open(ConfiguratorApp.Find(), ConfiguratorApp.UpdateEverything);
        }
    }
}
