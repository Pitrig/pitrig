using System;
using System.Diagnostics;
using System.IO;

namespace Pitrig.SimHub
{
    internal static class PluginVersion
    {
        private static readonly TimeSpan ReadInterval = TimeSpan.FromSeconds(10);

        private static string waiting;
        private static DateTime readAt = DateTime.MinValue;

        public static string Running { get; } = typeof(PluginVersion).Assembly.GetName().Version.ToString(3);

        public static string Waiting()
        {
            var now = DateTime.UtcNow;
            if (now - readAt < ReadInterval) return waiting;
            readAt = now;
            var onDisk = OnDisk();
            waiting = FirmwareVersion.IsOlder(Running, onDisk) ? onDisk : null;
            return waiting;
        }

        private static string OnDisk()
        {
            try
            {
                var file = typeof(PluginVersion).Assembly.Location;
                return string.IsNullOrEmpty(file) ? null : FirmwareVersion.Plain(FileVersionInfo.GetVersionInfo(file).FileVersion);
            }
            catch (Exception exception) when (exception is IOException || exception is UnauthorizedAccessException ||
                                              exception is NotSupportedException)
            {
                return null;
            }
        }
    }
}
