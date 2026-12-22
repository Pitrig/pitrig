using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using System.Threading;

namespace Pitrig.SimHub
{
    internal sealed class KnobMotor
    {
        private const double TickMs = 1;
        private const int StopMs = 500;
        private const int ReleaseAttempts = 10;
        private const int ReleasePauseMs = 10;

        private readonly AutoResetEvent wake = new AutoResetEvent(false);
        private readonly Stopwatch clock = Stopwatch.StartNew();
        private volatile KnobChannel[] channels = new KnobChannel[0];
        private volatile Thread thread;

        public double Now => clock.Elapsed.TotalMilliseconds;

        public void Load(KnobChannel[] next)
        {
            channels = next;
            if (next.Length > 0) Start();
            wake.Set();
        }

        public void Wake()
        {
            wake.Set();
        }

        public void Stop()
        {
            var stopped = thread;
            if (stopped == null) return;
            thread = null;
            wake.Set();
            stopped.Join(StopMs);
        }

        private void Start()
        {
            if (thread != null) return;
            thread = new Thread(Run) { IsBackground = true, Name = "Pitrig knobs", Priority = ThreadPriority.Highest };
            thread.Start();
        }

        private void Run()
        {
            var current = channels;
            try
            {
                using (var wait = new PreciseWait(wake))
                {
                    while (ReferenceEquals(thread, Thread.CurrentThread))
                    {
                        var latest = channels;
                        if (!ReferenceEquals(latest, current)) Release(current.Except(latest));
                        current = latest;
                        if (Tick(current)) wait.For(TickMs);
                        else wait.UntilWoken();
                    }
                }
            }
            catch (Exception exception)
            {
                Report(exception);
                if (ReferenceEquals(thread, Thread.CurrentThread)) thread = null;
            }
            Release(current);
        }

        private bool Tick(KnobChannel[] current)
        {
            var busy = false;
            foreach (var channel in current)
            {
                try
                {
                    busy |= channel.Tick(Now);
                }
                catch (Exception exception)
                {
                    Report(exception);
                }
            }
            return busy;
        }

        private static void Report(Exception exception)
        {
            if (PluginLog.FirstTime("knob motor " + exception.GetType().FullName))
            {
                PluginLog.Warn("a knob could not press its key: " + exception);
            }
        }

        private void Release(IEnumerable<KnobChannel> released)
        {
            foreach (var channel in released)
            {
                for (var attempt = 1; !channel.Release(Now) && attempt < ReleaseAttempts; attempt += 1)
                {
                    Thread.Sleep(ReleasePauseMs);
                }
            }
        }
    }
}
