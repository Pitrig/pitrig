using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;

namespace Pitrig.SimHub
{
    internal sealed partial class PluginHub
    {
        private static bool SamePort(string left, string right)
        {
            return string.Equals(left, right, StringComparison.OrdinalIgnoreCase);
        }

        private List<KnownPort> KnownPorts()
        {
            lock (settingsGate) return settings.KnownPorts?.ToList() ?? new List<KnownPort>();
        }

        private void Remember(KnownPort port)
        {
            lock (settingsGate)
            {
                var known = settings.KnownPorts ?? new List<KnownPort>();
                var same = known.FirstOrDefault(entry => SamePort(entry.Name, port.Name) && entry.BaudRate == port.BaudRate);
                if (same != null && same.SilentRuns == 0) return;
                if (same != null) port = same;
                port.SilentRuns = 0;
                settings.KnownPorts = known
                    .Where(entry => !string.Equals(entry.Name, port.Name, StringComparison.OrdinalIgnoreCase))
                    .Concat(new[] { port })
                    .ToList();
            }
            Interlocked.Exchange(ref settingsDirty, 1);
        }

        private void SaveForeign(List<string> names)
        {
            lock (settingsGate) settings.ForeignPorts = names;
            Interlocked.Exchange(ref settingsDirty, 1);
        }

        private void Verdict(string port, bool answered)
        {
            lock (settingsGate)
            {
                var known = settings.KnownPorts?.FirstOrDefault(entry => SamePort(entry.Name, port));
                if (known == null || (answered && known.SilentRuns == 0)) return;
                known.SilentRuns = answered ? 0 : known.SilentRuns + 1;
                if (known.SilentRuns >= ForgetAfterSilentRuns)
                {
                    settings.KnownPorts = settings.KnownPorts.Where(entry => entry != known).ToList();
                    PluginLog.Info(port + " forgotten after " + ForgetAfterSilentRuns + " starts without a Pitrig answer");
                }
            }
            Interlocked.Exchange(ref settingsDirty, 1);
        }
    }
}
