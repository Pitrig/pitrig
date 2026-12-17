using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;

namespace Pitrig.SimHub
{
    internal static class PluginLog
    {
        private const string Prefix = "Pitrig: ";
        private const int RecentLimit = 50;
        private const int TextLimit = 500;

        private static readonly HashSet<string> Reported = new HashSet<string>();
        private static readonly Queue<Dictionary<string, object>> Problems = new Queue<Dictionary<string, object>>();

        public static void Info(string message)
        {
            global::SimHub.Logging.Current.Info(Prefix + message);
        }

        public static void Warn(string message)
        {
            Remember("warn", message);
            global::SimHub.Logging.Current.Warn(Prefix + message);
        }

        public static bool FirstTime(string key)
        {
            lock (Reported)
            {
                return Reported.Add(key);
            }
        }

        public static List<Dictionary<string, object>> RecentProblems()
        {
            lock (Problems)
            {
                return Problems.Select(entry => new Dictionary<string, object>(entry)).ToList();
            }
        }

        private static void Remember(string level, string message)
        {
            var text = HomeFolder.Strip(message ?? string.Empty);
            var entry = new Dictionary<string, object>
            {
                ["at"] = DateTime.UtcNow.ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'", CultureInfo.InvariantCulture),
                ["level"] = level,
                ["source"] = "plugin",
                ["text"] = ReportBody.Cut(text, TextLimit)
            };
            lock (Problems)
            {
                Problems.Enqueue(entry);
                while (Problems.Count > RecentLimit) Problems.Dequeue();
            }
        }
    }
}
