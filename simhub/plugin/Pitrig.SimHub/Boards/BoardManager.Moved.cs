using System;
using System.Collections.Generic;
using System.Linq;

namespace Pitrig.SimHub
{
    internal sealed partial class BoardManager
    {
        private const int MovedDelayMs = 30000;
        private const int BridgeBaudRate = 460800;
        private const int CheckAttempts = 8;
        private const int LostChecks = 3;

        private readonly HashSet<string> checking = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        private readonly HashSet<string> occupied = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        private readonly Dictionary<string, int> lostChecks = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
        private HashSet<string> foreign = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        private List<UnknownPort> unknownView = new List<UnknownPort>();
        private Action<List<string>> saveForeign = names => { };
        private HashSet<string> rememberedBridges = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        private string rememberedNames;
        private double missingSince = double.NaN;

        public void TrackForeign(IEnumerable<string> names, Action<List<string>> save)
        {
            if (running) return;
            foreign = new HashSet<string>(names, StringComparer.OrdinalIgnoreCase);
            saveForeign = save;
            checking.Clear();
            occupied.Clear();
            lostChecks.Clear();
            missingSince = double.NaN;
        }

        public List<UnknownPort> UnknownPorts()
        {
            lock (gate) return unknownView.ToList();
        }

        private void Check(string port)
        {
            if (!IsKind(kinds, port, PortKind.Bridge) || IsRemembered(port)) return;
            silentTries.Remove(port);
            occupied.Remove(port);
            checking.Add(port);
        }

        private void LearnChecked()
        {
            foreach (var port in checking.Where(ports.HasAnswered).ToList())
            {
                int baudRate;
                lock (gate)
                {
                    var session = sessions.FirstOrDefault(item => string.Equals(item.PortName, port, StringComparison.OrdinalIgnoreCase));
                    if (session == null) continue;
                    baudRate = session.BaudRate;
                }
                checking.Remove(port);
                remember(new KnownPort { Name = port, BaudRate = baudRate });
                if (foreign.Remove(port)) saveForeign(foreign.ToList());
                PluginLog.Info(port + " answered as a Pitrig board and is remembered");
            }
        }

        private bool EndCheck(BoardSession session, double now)
        {
            var port = session.PortName;
            if (!checking.Remove(port)) return false;
            retryAt[port] = now + MovedDelayMs;
            if (session.State == BoardState.Busy) occupied.Add(port);
            if (session.State == BoardState.Lost)
            {
                lostChecks.TryGetValue(port, out var lost);
                lostChecks[port] = lost + 1;
            }
            if (session.State == BoardState.Silent && foreign.Add(port)) saveForeign(foreign.ToList());
            PluginLog.Info(port + " was checked for a Pitrig board: " + session.State);
            return true;
        }

        private void ForgetAbsent()
        {
            checking.IntersectWith(present);
            occupied.IntersectWith(present);
            foreach (var port in lostChecks.Keys.Where(port => !present.Contains(port)).ToList()) lostChecks.Remove(port);
            var before = foreign.Count;
            foreign.IntersectWith(present);
            if (foreign.Count != before) saveForeign(foreign.ToList());
        }

        private void FindMoved(HashSet<string> holds, double now)
        {
            checking.ExceptWith(holds);
            var known = knownPorts();
            var unknown = present.Where(port => IsKind(kinds, port, PortKind.Bridge) && !holds.Contains(port) &&
                                                !Names(known, port) && !silentTries.ContainsKey(port))
                .OrderBy(port => port, StringComparer.OrdinalIgnoreCase).ToList();
            lock (gate)
            {
                unknownView = unknown.Select(port => new UnknownPort
                {
                    Port = port,
                    Checking = checking.Contains(port),
                    Foreign = foreign.Contains(port),
                    Occupied = occupied.Contains(port)
                }).ToList();
            }
            var bridges = RememberedBridges(known);
            if (holds.Count > 0 || bridges.Count == 0 || bridges.Any(MayAnswer))
            {
                missingSince = double.NaN;
                return;
            }
            if (double.IsNaN(missingSince)) missingSince = now;
            if (now - missingSince < MovedDelayMs || checking.Count > 0) return;
            var next = unknown.FirstOrDefault(port => !foreign.Contains(port) &&
                                                     !(lostChecks.TryGetValue(port, out var lost) && lost >= LostChecks) &&
                                                     !(retryAt.TryGetValue(port, out var at) && now < at));
            if (next != null) Check(next);
        }

        private bool MayAnswer(string port)
        {
            return present.Contains(port) && (ports.HasAnswered(port) || !silentTries.ContainsKey(port));
        }

        private HashSet<string> RememberedBridges(List<KnownPort> known)
        {
            var names = string.Join("\n", known.Select(port => port.Name));
            if (names == rememberedNames) return rememberedBridges;
            var wanted = new HashSet<string>(known.Select(port => port.Name), StringComparer.OrdinalIgnoreCase);
            var found = BoardPorts.Kinds(wanted);
            rememberedBridges = new HashSet<string>(wanted.Where(port => IsKind(found, port, PortKind.Bridge)),
                StringComparer.OrdinalIgnoreCase);
            rememberedNames = names;
            return rememberedBridges;
        }

        private int DefaultBaudRate(List<KnownPort> known, PortKind kind)
        {
            if (kind != PortKind.Bridge) return NativeBaudRate;
            var bridges = RememberedBridges(known);
            var last = known.LastOrDefault(port => port.BaudRate > 0 && bridges.Contains(port.Name));
            return last?.BaudRate ?? BridgeBaudRate;
        }

        private bool IsRemembered(string port)
        {
            return Names(knownPorts(), port);
        }

        private static bool Names(List<KnownPort> known, string port)
        {
            return known.Any(entry => string.Equals(entry.Name, port, StringComparison.OrdinalIgnoreCase));
        }
    }
}
