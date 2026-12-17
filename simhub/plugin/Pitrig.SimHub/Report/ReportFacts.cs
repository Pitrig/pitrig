using System;
using System.Collections.Generic;
using System.Linq;
using Microsoft.Win32;

namespace Pitrig.SimHub
{
    internal static class ReportFacts
    {
        private const string AppName = "Pitrig SimHub plugin";
        private const string WindowsKey = @"SOFTWARE\Microsoft\Windows NT\CurrentVersion";

        private static readonly Lazy<string> Windows = new Lazy<string>(ReadSystem);

        public static string OperatingSystem => Windows.Value;

        public static string Arch => Environment.Is64BitOperatingSystem ? "x64" : "ia32";

        public static Dictionary<string, object> App()
        {
            return new Dictionary<string, object>
            {
                ["name"] = AppName,
                ["version"] = PluginVersion.Running,
                ["official"] = UsageReporter.OfficialBuild(),
                ["os"] = OperatingSystem,
                ["arch"] = Arch,
                ["language"] = UiText.LanguageCode,
                ["runtime"] = new Dictionary<string, object>
                {
                    ["clr"] = Environment.Version.ToString(),
                    ["process"] = Environment.Is64BitProcess ? "x64" : "ia32",
                    ["simhub"] = UsageReporter.InstalledSimHub
                }
            };
        }

        public static void AddPlugin(Dictionary<string, object> plugin, PitrigPlugin owner)
        {
            plugin["version"] = PluginVersion.Running;
            plugin["simhub"] = UsageReporter.InstalledSimHub;
            plugin["enabled"] = owner.Settings.Enabled;
            plugin["linkPort"] = owner.Settings.Port;
            plugin["configuratorConnected"] = owner.Hub.Link.Target.Length > 0;
        }

        public static void AddCar(Dictionary<string, object> plugin, PluginHub hub)
        {
            var status = hub.Status;
            plugin["game"] = hub.RunningGame;
            plugin["car"] = status?.CarModel;
            plugin["track"] = status?.TrackName;
            plugin["sessionType"] = status?.SessionTypeName;
        }

        public static Dictionary<string, object> Board(Dictionary<string, object> plugin, PluginHub hub)
        {
            var boards = hub.Boards.Describe();
            var main = boards.OrderBy(board => board.State == BoardState.Streaming ? 0 : 1).FirstOrDefault();
            var busy = hub.Boards.BusyPorts();
            var silent = hub.Boards.SilentPorts().Select(item => item.Port).ToList();
            if (main == null && busy.Count == 0 && silent.Count == 0) return null;
            var described = main == null
                ? new Dictionary<string, object> { ["status"] = "none" }
                : Describe(main);
            if (main != null)
            {
                plugin["port"] = main.Port;
                plugin["baud"] = main.BaudRate;
                plugin["bytesPerSecond"] = (int)Math.Round(main.BytesPerSecond);
                plugin["board"] = main.Board;
                plugin["firmware"] = main.Firmware;
            }
            var others = boards.Where(board => !ReferenceEquals(board, main)).Select(Describe).ToList();
            if (others.Count > 0) described["others"] = others;
            if (busy.Count > 0) described["busyPorts"] = busy;
            if (silent.Count > 0) described["silentPorts"] = silent;
            return described;
        }

        private static Dictionary<string, object> Describe(BoardStatus board)
        {
            return new Dictionary<string, object>
            {
                ["status"] = board.State.ToString(),
                ["port"] = board.Port,
                ["baud"] = board.BaudRate,
                ["bytesPerSecond"] = (int)Math.Round(board.BytesPerSecond),
                ["board"] = board.Board,
                ["firmware"] = board.Firmware,
                ["fields"] = board.Fields,
                ["unreadSettings"] = board.UnreadSettings
            };
        }

        private static string ReadSystem()
        {
            return "win32 " + (WindowsRelease() ?? Environment.OSVersion.Version.ToString(3));
        }

        private static string WindowsRelease()
        {
            try
            {
                var view = Environment.Is64BitOperatingSystem ? RegistryView.Registry64 : RegistryView.Default;
                using (var root = RegistryKey.OpenBaseKey(RegistryHive.LocalMachine, view))
                using (var key = root.OpenSubKey(WindowsKey))
                {
                    if (key?.GetValue("CurrentMajorVersionNumber") is int major &&
                        key.GetValue("CurrentMinorVersionNumber") is int minor &&
                        key.GetValue("CurrentBuildNumber") is string build)
                    {
                        return major + "." + minor + "." + build;
                    }
                    return null;
                }
            }
            catch (Exception exception) when (exception is UnauthorizedAccessException ||
                                              exception is System.Security.SecurityException ||
                                              exception is System.IO.IOException)
            {
                return null;
            }
        }
    }
}
