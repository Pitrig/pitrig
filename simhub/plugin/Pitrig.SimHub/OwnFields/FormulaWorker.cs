using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.Threading;

namespace Pitrig.SimHub
{
    internal sealed class FormulaWorker
    {
        private const double LimitMs = 3000;
        private const double LongestStepMs = 100;
        private const int IdleMs = 60000;

        private readonly object gate = new object();
        private readonly Queue<OwnReading> waiting = new Queue<OwnReading>();
        private Thread thread;
        private OwnReading current;
        private double spentMs;
        private double watchedAt;

        public bool IsFree
        {
            get { lock (gate) return current == null && waiting.Count == 0; }
        }

        public void Take(OwnReading reading)
        {
            lock (gate)
            {
                reading.Take();
                waiting.Enqueue(reading);
                if (thread == null) Start();
                else Monitor.Pulse(gate);
            }
        }

        public void Watch(double now)
        {
            Thread stuck;
            lock (gate)
            {
                spentMs = current == null ? 0 : spentMs + Math.Min(now - watchedAt, LongestStepMs);
                watchedAt = now;
                if (spentMs < LimitMs) return;
                stuck = thread;
                current.Stop(now, stuck);
                thread = null;
                current = null;
                if (waiting.Count > 0) Start();
            }
            ThreadPool.QueueUserWorkItem(state => End(stuck));
        }

        private static void End(Thread stuck)
        {
            if (PluginLog.FirstTime(nameof(FormulaWorker))) PluginLog.Warn("a formula runs for too long, the plugin stops it");
            try
            {
                stuck.Abort();
            }
            catch (Exception exception)
            {
                PluginLog.Warn("a formula could not be stopped: " + exception.Message);
            }
        }

        private void Start()
        {
            var culture = Thread.CurrentThread.CurrentCulture;
            thread = new Thread(() => Run(culture)) { IsBackground = true, Name = "Pitrig formulas" };
            thread.Start();
        }

        private void Run(CultureInfo culture)
        {
            Thread.CurrentThread.CurrentCulture = culture;
            var engine = new FormulaEngine();
            var clock = new Stopwatch();
            while (Next(out var reading))
            {
                clock.Restart();
                var outcome = reading.Evaluate(engine);
                lock (gate)
                {
                    if (!ReferenceEquals(thread, Thread.CurrentThread)) return;
                    reading.Finish(outcome, clock.Elapsed.TotalMilliseconds);
                    current = null;
                }
            }
        }

        private bool Next(out OwnReading reading)
        {
            lock (gate)
            {
                while (waiting.Count == 0 && Monitor.Wait(gate, IdleMs))
                {
                }
                reading = waiting.Count > 0 ? waiting.Dequeue() : null;
                current = reading;
                spentMs = 0;
                if (reading == null) thread = null;
                return reading != null;
            }
        }
    }
}
