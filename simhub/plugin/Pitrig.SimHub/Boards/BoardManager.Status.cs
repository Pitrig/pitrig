using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;

namespace Pitrig.SimHub
{
    internal sealed partial class BoardManager
    {
        private volatile bool playing;

        public bool Playing
        {
            set => playing = value;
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
                    RetrySeconds = double.IsPositiveInfinity(item.RetryAt)
                        ? -1
                        : (int)Math.Max(1, Math.Ceiling((item.RetryAt - now) / 1000))
                }).ToList();
            }
        }

        public void TryNow(string port)
        {
            tryNow.Enqueue(port);
            nudge.Set();
        }

        private double SilentDelay(string port)
        {
            silentTries.TryGetValue(port, out var tries);
            silentTries[port] = tries += 1;
            var remembered = knownPorts().Any(known => string.Equals(known.Name, port, StringComparison.OrdinalIgnoreCase));
            kinds.TryGetValue(port, out var kind);
            var again = remembered || ports.HasAnswered(port) || (kind == PortKind.Native && tries < NativeSilentTries);
            return again ? SilentRetryMs : double.PositiveInfinity;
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
                    view.Add(new SilentStatus { Port = port, Trying = session != null, RetryAt = at });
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
                foreach (var session in sessions)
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
                       "\nplaying=" + (playing ? "1" : "0") + "\n";
            }
        }
    }
}
