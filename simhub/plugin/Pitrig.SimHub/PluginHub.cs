using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using System.Net.Sockets;
using System.Threading;
using GameReaderCommon;
using SimHub.Plugins;

namespace Pitrig.SimHub
{
    internal sealed class PluginHub
    {
        private const double ChangesIntervalMs = 100;
        private const double CostWeight = 0.02;
        private const double SecondMs = 1000;
        private const int ForgetAfterSilentRuns = 3;
        private const int LinkRetryMs = 5000;

        private static readonly Lazy<PluginHub> Instance = new Lazy<PluginHub>(() => new PluginHub());

        private readonly Stopwatch clock = Stopwatch.StartNew();
        private readonly FieldValues values = new FieldValues();
        private readonly TelemetryState state = new TelemetryState();
        private readonly double[] due = new double[TelemetryCatalog.Fields.Length];
        private readonly bool[] wanted = new bool[TelemetryCatalog.Fields.Length];
        private readonly object settingsGate = new object();
        private readonly ConfiguratorLink link;
        private readonly BoardManager boards;
        private readonly UsageReporter usage;
        private readonly ReleaseCheck releases = new ReleaseCheck();
        private readonly object linkGate = new object();
        private Timer linkRetry;
        private volatile string error;
        private volatile bool portInUse;
        private PitrigPlugin owner;
        private PluginSettings settings = new PluginSettings();
        private int settingsDirty;
        private int stateStale = 1;
        private volatile bool running;
        private volatile bool playing;
        private int linkPort = -1;
        private long costNanoseconds;
        private int updates;
        private int updatesPerSecond;
        private double secondStartedAt;

        private PluginHub()
        {
            link = new ConfiguratorLink(clock);
            boards = new BoardManager(values, link, clock, state.Inputs);
            usage = new UsageReporter(boards);
            state.Inputs.Listen(link.ReportInput);
            AppDomain.CurrentDomain.ProcessExit += (sender, arguments) => Shutdown();
        }

        public static PluginHub Shared => Instance.Value;

        public string Error => error;

        public bool PortInUse => portInUse;

        public string RunningGame => state.Status != null ? state.GameName : null;

        public StatusDataBase Status => state.Status;

        public ReleaseCheck Releases => releases;

        public bool Playing => playing;

        public ConfiguratorLink Link => link;

        public BoardManager Boards => boards;

        public string ShiftSource => state.Shifts.Source;

        public InputState Inputs => state.Inputs;

        public double CostMicroseconds => Interlocked.Read(ref costNanoseconds) / 1000.0;

        public int UpdatesPerSecond => Volatile.Read(ref updatesPerSecond);

        public void Attach(PitrigPlugin plugin)
        {
            owner = plugin;
            Interlocked.Exchange(ref stateStale, 1);
            Apply(plugin.Settings);
            usage.Start();
            releases.Start();
        }

        public void Detach(PitrigPlugin plugin)
        {
            if (ReferenceEquals(owner, plugin)) owner = null;
        }

        public void Apply(PluginSettings next)
        {
            lock (settingsGate) settings = next;
            if (!next.Enabled)
            {
                Shutdown();
                return;
            }
            if (!running) Interlocked.Exchange(ref stateStale, 1);
            TryOpenLink();
            boards.Start(KnownPorts, Remember, Verdict);
            running = true;
        }

        private void TryOpenLink()
        {
            lock (linkGate)
            {
                int wanted;
                lock (settingsGate) wanted = settings.Port;
                if (linkPort == wanted && link.IsOpen) return;
                try
                {
                    link.Start(wanted, boards.Nudge);
                    linkPort = wanted;
                    error = null;
                    portInUse = false;
                    linkRetry?.Dispose();
                    linkRetry = null;
                }
                catch (Exception exception)
                {
                    linkPort = -1;
                    portInUse = exception is SocketException socket && socket.SocketErrorCode == SocketError.AddressAlreadyInUse;
                    error = exception.Message;
                    if (linkRetry == null) linkRetry = new Timer(RetryLink, null, LinkRetryMs, LinkRetryMs);
                }
            }
        }

        private void RetryLink(object unused)
        {
            lock (linkGate)
            {
                if (running) TryOpenLink();
            }
        }

        public void Shutdown()
        {
            running = false;
            boards.Stop();
            lock (linkGate)
            {
                linkRetry?.Dispose();
                linkRetry = null;
                link.Close();
                linkPort = -1;
                error = null;
                portInUse = false;
            }
        }

        public void Update(PluginManager pluginManager, GameData data)
        {
            playing = data != null && data.GameRunning;
            if (!running) return;
            var started = clock.ElapsedTicks;
            var now = clock.Elapsed.TotalMilliseconds;
            if (Interlocked.Exchange(ref settingsDirty, 0) == 1) owner?.SaveSettings();
            if (Interlocked.Exchange(ref stateStale, 0) == 1) state.Reset();
            PluginSettings current;
            lock (settingsGate) current = settings;
            UpdateState(pluginManager, data, current, now);
            usage.ObserveGame(state.GameName, state.Status != null);
            Array.Clear(wanted, 0, wanted.Length);
            boards.CollectWanted(wanted);
            link.CollectWanted(wanted);
            var fields = TelemetryCatalog.Fields;
            for (var index = 0; index < fields.Length; index += 1)
            {
                if (!wanted[index] || now < due[index]) continue;
                due[index] = Math.Max(due[index] + IntervalOf(fields[index].Rate), now);
                values.Set(index, ReadField(fields[index]));
            }
            link.Publish(values, state.Inputs);
            boards.Playing = playing;
            boards.WakeAll();
            Measure(started, now);
        }

        private void UpdateState(PluginManager pluginManager, GameData data, PluginSettings current, double now)
        {
            try
            {
                state.Update(pluginManager, data, current, now);
            }
            catch (Exception exception)
            {
                if (PluginLog.FirstTime("state " + exception.GetType().FullName + " " + exception.TargetSite))
                {
                    PluginLog.Warn("telemetry state update failed, fields it feeds keep their last values: " + exception);
                }
            }
        }

        private string ReadField(TelemetryField field)
        {
            try
            {
                return FieldReader.Read(state, field);
            }
            catch (Exception exception)
            {
                if (PluginLog.FirstTime(field.Name))
                {
                    PluginLog.Warn(field.Name + " could not be read and is sent as its fallback: " + exception);
                }
                return field.Fallback;
            }
        }

        public bool IsPitrigPort(string port)
        {
            if (string.IsNullOrEmpty(port)) return false;
            return link.HeldPorts().Any(held => SamePort(held, port)) ||
                   boards.Describe().Any(board => SamePort(board.Port, port)) ||
                   KnownPorts().Any(known => SamePort(known.Name, port));
        }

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

        private void Measure(long started, double now)
        {
            var elapsed = (clock.ElapsedTicks - started) * 1e9 / Stopwatch.Frequency;
            PluginTrace.Update(now, elapsed / 1000);
            var smoothed = Interlocked.Read(ref costNanoseconds);
            Interlocked.Exchange(ref costNanoseconds, (long)(smoothed + (elapsed - smoothed) * CostWeight));
            updates += 1;
            if (now - secondStartedAt < SecondMs) return;
            Volatile.Write(ref updatesPerSecond, updates);
            updates = 0;
            secondStartedAt = now;
        }

        private static double IntervalOf(FieldRate rate)
        {
            switch (rate)
            {
                case FieldRate.Fast:
                    return 1000.0 / TelemetryCatalog.FastHertz;
                case FieldRate.Normal:
                    return 1000.0 / TelemetryCatalog.NormalHertz;
                case FieldRate.Slow:
                    return 1000.0 / TelemetryCatalog.SlowHertz;
                default:
                    return ChangesIntervalMs;
            }
        }
    }
}
