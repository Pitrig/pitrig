using System;
using System.Linq;

namespace Pitrig.SimHub
{
    internal static class LovelyPlugin
    {
        public const string Website = "https://lsr.gg/plugin";

        private const string AssemblyPrefix = "LovelySimRacing";
        private const double RecheckSeconds = 5;

        private static bool found;
        private static DateTime checkedAt = DateTime.MinValue;

        public static bool Installed
        {
            get
            {
                if (found || (DateTime.UtcNow - checkedAt).TotalSeconds < RecheckSeconds) return found;
                checkedAt = DateTime.UtcNow;
                found = AppDomain.CurrentDomain.GetAssemblies().Any(assembly =>
                    assembly.GetName().Name?.StartsWith(AssemblyPrefix, StringComparison.OrdinalIgnoreCase) == true);
                return found;
            }
        }
    }
}
