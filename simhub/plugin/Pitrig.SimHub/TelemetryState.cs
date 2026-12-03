using System;
using System.Linq;
using GameReaderCommon;
using SimHub.Plugins;

namespace Pitrig.SimHub
{
    internal sealed class TelemetryState
    {
        private const double LapTimerJumpMs = 1000;

        private string session;
        private int completedLaps;
        private TimeSpan lastLap;
        private TimeSpan bestLap;
        private TimeSpan lapTimer;
        private double lapTimerAt;
        private bool lapTouchedPit;

        public PluginManager Manager { get; private set; }

        public double Now { get; private set; }

        public double? LapCompletedAt { get; private set; }

        public bool LapTimerStale { get; private set; }

        public double? PreviousBestSeconds { get; private set; }

        public string GameName { get; private set; }

        public StatusDataBase Status { get; private set; }

        public Opponent Player { get; private set; }

        public double FuelMargin { get; private set; }
        public double FuelMarginLaps { get; private set; }

        public bool UseTeamLinq { get; private set; }

        public bool CheckeredShown { get; private set; }

        public bool TimedSessionSeen { get; private set; }

        public double? CleanLapSeconds { get; private set; }

        public SectorTracker Sectors { get; } = new SectorTracker();

        public LapValidity Validity { get; } = new LapValidity();

        public WheelAverages Averages { get; } = new WheelAverages();

        public TemperatureBands Bands { get; } = new TemperatureBands();

        public ShiftLights Shifts { get; } = new ShiftLights();

        public InputState Inputs { get; } = new InputState();

        public Standings Standings { get; } = new Standings();

        public ClassOpponents ClassOpponents { get; } = new ClassOpponents();

        public EnergyTracker Energy { get; } = new EnergyTracker();

        public DamageHits Hits { get; } = new DamageHits();

        public Penalties Penalties { get; } = new Penalties();

        public PitStopTimer PitStops { get; } = new PitStopTimer();

        public StintTracker Stint { get; } = new StintTracker();

        public TrackMaps Maps { get; } = new TrackMaps();

        public void Reset()
        {
            session = null;
            completedLaps = 0;
            CheckeredShown = false;
            TimedSessionSeen = false;
            CleanLapSeconds = null;
            Sectors.Reset();
        }

        public void Update(PluginManager manager, GameData data, PluginSettings settings, double now)
        {
            Manager = manager;
            Now = now;
            GameName = data?.GameName;
            Status = data?.GameRunning == true ? data.NewData : null;
            Player = Status?.Opponents?.FirstOrDefault(opponent => opponent.IsPlayer);
            FuelMargin = settings.FuelMargin;
            FuelMarginLaps = settings.FuelMarginLaps;
            UseTeamLinq = settings.TeamLinq && LovelyPlugin.Installed;
            Bands.Update(settings);
            Shifts.Update(manager, Status, data?.GameName);
            Averages.Sample(this, data, now, settings.AverageLaps);
            if (Status == null)
            {
                Stint.Suspend();
                return;
            }
            Maps.Update(this);
            var lapCompleted = Status.CompletedLaps > completedLaps;
            var newSession = NewSession();
            if (newSession)
            {
                CheckeredShown = false;
                TimedSessionSeen = false;
                CleanLapSeconds = null;
                LapCompletedAt = null;
                LapTimerStale = false;
                PreviousBestSeconds = null;
                bestLap = Status.BestLapTime;
                lapTimer = Status.CurrentLapTime;
                lapTimerAt = now;
                lastLap = Status.LastLapTime;
                lapTouchedPit = true;
                Sectors.Reset();
                Validity.Reset();
                Energy.Reset();
                PitStops.Reset();
                Stint.Reset(Status.CompletedLaps);
            }
            else if (lapCompleted)
            {
                LapCompletedAt = now;
            }
            TrackLapTimer(now);
            TrackBestLap();
            if ((newSession ? null : TeamLinq.Switch(this, "Flag.Checkered")) ?? Status.Flag_Checkered > 0) CheckeredShown = true;
            if (SessionComputations.TimedSession(this) == true) TimedSessionSeen = true;
            Validity.Update(this);
            Hits.Update(this);
            Penalties.Update(this);
            var inPit = Status.IsInPitLane > 0 || Status.IsInPit > 0;
            TrackCleanLap(inPit);
            PitStops.Update(Status.IsInPitLane > 0, now);
            Stint.Update(inPit, data.GamePaused || data.GameInMenu, Status.CompletedLaps, Status.SessionTimeLeft, now);
            Energy.Update(this, lapCompleted, inPit);
            Sectors.Update(Status.CurrentSectorIndex, TimingComputations.LiveDeltaSeconds(this),
                Computed.Seconds(Status.BestLapTime));
        }

        private void TrackLapTimer(double now)
        {
            var timer = Status.CurrentLapTime;
            var startedAhead = lapTimer <= TimeSpan.Zero && timer.TotalMilliseconds > now - lapTimerAt + LapTimerJumpMs;
            if (timer <= TimeSpan.Zero || timer < lapTimer) LapTimerStale = false;
            else if (startedAhead) LapTimerStale = true;
            lapTimer = timer;
            lapTimerAt = now;
        }

        private void TrackBestLap()
        {
            var best = Status.BestLapTime;
            if (best == bestLap) return;
            if (bestLap > TimeSpan.Zero && best > TimeSpan.Zero && best < bestLap)
            {
                PreviousBestSeconds = Computed.Seconds(bestLap);
            }
            bestLap = best;
        }

        private void TrackCleanLap(bool inPit)
        {
            if (inPit) lapTouchedPit = true;
            if (Status.LastLapTime == lastLap) return;
            if (!lapTouchedPit) CleanLapSeconds = Computed.Seconds(Status.LastLapTime) ?? CleanLapSeconds;
            lastLap = Status.LastLapTime;
            lapTouchedPit = inPit;
        }

        private bool NewSession()
        {
            var identity = Status.CarId + "|" + Status.TrackId + "|" + Status.SessionTypeName;
            var restarted = identity != session || Status.CompletedLaps < completedLaps;
            session = identity;
            completedLaps = Status.CompletedLaps;
            return restarted;
        }
    }
}
