using System.Collections.Generic;

namespace Pitrig.SimHub
{
    internal static class PluginLog
    {
        private const string Prefix = "Pitrig: ";

        private static readonly HashSet<string> Reported = new HashSet<string>();

        public static void Info(string message)
        {
            global::SimHub.Logging.Current.Info(Prefix + message);
        }

        public static void Warn(string message)
        {
            global::SimHub.Logging.Current.Warn(Prefix + message);
        }

        public static bool FirstTime(string key)
        {
            lock (Reported)
            {
                return Reported.Add(key);
            }
        }
    }
}
