using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;

namespace Pitrig.SimHub
{
    internal sealed partial class BoardManager
    {
        private const double OfferQuietMs = 10000;

        private volatile bool playing;
        private double playedAt;

        public bool Playing
        {
            set => playing = value;
        }

        private void OfferFirmware(double now)
        {
            if (playing) playedAt = now;
            var quiet = now - playedAt >= OfferQuietMs;
            lock (gate)
            {
                foreach (var session in sessions)
                {
                    session.OffersFirmware = quiet && FirmwareVersion.IsOlder(session.Firmware) &&
                                             kinds.TryGetValue(session.PortName, out var kind) && kind != PortKind.Unknown;
                }
            }
        }

        public List<SilentStatus> SilentPorts()
        {
            var now = clock.Elapsed.TotalMilliseconds;
            lock (gate)
            {
                return silentView.Select(item => new SilentStatus
                {
                    Port = item.Port,
                    Trying = item.Trying,
                    Failed = item.Failed,
                    RetrySeconds = double.IsPositiveInfinity(item.RetryAt)
                        ? -1
                        : (int)Math.Max(1, Math.Ceiling((item.RetryAt - now) / 1000))
                }).ToList();
            }
        }

        public string UnfedReason()
        {
            if (!running || link.HeldPorts().Count > 0) return null;
            var known = new HashSet<string>(knownPorts().Select(port => port.Name), StringComparer.OrdinalIgnoreCase);
            var plugged = present;
            var kindOf = kinds;
            lock (gate)
            {
                if (sessions.Any(session => session.State == BoardState.Streaming)) return null;
                if (sessions.Any(session => session.State == BoardState.SafeMode)) return "safe_mode";
                if (busy.Count > 0) return "busy";
                if (silentView.Count > 0) return silentView.Any(item => !item.Failed) ? "silent" : "lost";
                if (sessions.Any(session => !unknownView.Any(item => string.Equals(item.Port, session.PortName, StringComparison.OrdinalIgnoreCase))))
                    return null;
            }
            if (plugged.Any(port => known.Contains(port) || IsKind(kindOf, port, PortKind.Native))) return "lost";
            if (plugged.Any(port => IsKind(kindOf, port, PortKind.Bridge))) return "unknown_port";
            return known.Count > 0 ? "unplugged" : "none";
        }

        private static bool IsKind(Dictionary<string, PortKind> kinds, string port, PortKind kind)
        {
            return kinds.TryGetValue(port, out var found) && found == kind;
        }

        public void TryNow(string port)
        {
            tryNow.Enqueue(port);
            nudge.Set();
        }

        private double SilentDelay(string port)
        {
            var tries = Count(silentTries, port);
            kinds.TryGetValue(port, out var kind);
            var again = IsRemembered(port) || ports.HasAnswered(port) || (kind == PortKind.Native && tries < NativeSilentTries);
            return again ? SilentRetryMs : double.PositiveInfinity;
        }

        private double LostDelay(string port)
        {
            if (Count(lostTries, port) < LostTries) return LostRetryMs;
            if (!silentTries.ContainsKey(port)) silentTries[port] = 0;
            return SilentRetryMs;
        }

        private static int Count(Dictionary<string, int> tries, string port)
        {
            tries.TryGetValue(port, out var count);
            return tries[port] = count + 1;
        }

        private void PublishSilent()
        {
            var view = new List<SilentStatus>();
            lock (gate)
            {
                foreach (var port in silentTries.Keys.ToList())
                {
                    var session = sessions.FirstOrDefault(item => string.Equals(item.PortName, port, StringComparison.OrdinalIgnoreCase));
                    if (session != null && (session.State == BoardState.Streaming || session.State == BoardState.SafeMode))
                    {
                        silentTries.Remove(port);
                        continue;
                    }
                    if (!present.Contains(port) || !retryAt.TryGetValue(port, out var at)) at = 0;
                    view.Add(new SilentStatus { Port = port, Trying = session != null, Failed = lostTries.ContainsKey(port), RetryAt = at });
                }
                silentView = view;
            }
        }

        private void Measure(double now)
        {
            lock (gate)
            {
                foreach (var session in sessions)
                {
                    if (!samples.TryGetValue(session.PortName, out var sample))
                    {
                        sample = new ByteRate();
                        samples[session.PortName] = sample;
                    }
                    sample.Update(session.BytesSent, now);
                    if (session.State == BoardState.Streaming || session.State == BoardState.SafeMode) busy.Remove(session.PortName);
                }
            }
        }

        private string Status(LinkDesired desired)
        {
            var boards = new List<string>();
            var released = new List<string>();
            lock (gate)
            {
                foreach (var session in sessions.Where(item => !checking.Contains(item.PortName)))
                {
                    boards.Add(string.Format(CultureInfo.InvariantCulture, "{0}@{1}:{2}", session.PortName,
                        session.BaudRate, session.Board));
                }
                released.AddRange(desired.Holds.Where(port =>
                    !sessions.Any(session => string.Equals(session.PortName, port, StringComparison.OrdinalIgnoreCase))));
                return "ack=" + desired.Sequence.ToString(CultureInfo.InvariantCulture) +
                       "\nboards=" + string.Join(",", boards) +
                       "\nreleased=" + string.Join(",", released) +
                       "\nbusy=" + string.Join(",", busy) +
                       "\nown=1\nplaying=" + (playing ? "1" : "0") + "\n" + inputs.Driven.Report;
            }
        }

        private string Details()
        {
            lock (gate)
            {
                var known = sessions.Where(item => item.Firmware.Length > 0 && !checking.Contains(item.PortName)).ToList();
                var safe = known.Where(item => item.State == BoardState.SafeMode).Select(item => item.PortName);
                return "firmware=" + PerPort(known, item => item.Firmware) +
                       "\nsafe=" + string.Join(",", safe) +
                       "\nids=" + PerPort(known.Where(item => item.ChipId.Length > 0), item => item.ChipId) + "\n";
            }
        }

        private static string PerPort(IEnumerable<BoardSession> boards, Func<BoardSession, string> value)
        {
            return string.Join(",", boards.Select(board => board.PortName + ":" + value(board)));
        }
    }
}
