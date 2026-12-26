using System.Linq;
using GameReaderCommon;
using SimHub.Plugins;

namespace Pitrig.SimHub
{
    internal sealed class TelemetryState
    {
        private string session;
        private int completedLaps;

        public PluginManager Manager { get; private set; }

        public double Now { get; private set; }

        public string GameName { get; private set; }

        public StatusDataBase Status { get; private set; }

        public Opponent Player { get; private set; }

        public double FuelMargin { get; private set; }
        public double FuelMarginLaps { get; private set; }

        public bool TeamLinqAvailable { get; private set; }

        public bool TeamLinqFirst { get; private set; }

        public bool TimedSessionSeen { get; private set; }

        public bool HybridSeen { get; private set; }

        public LapTimes Laps { get; } = new LapTimes();

        public SectorTracker Sectors { get; } = new SectorTracker();

        public ValidSectorBests SectorBests { get; } = new ValidSectorBests();

        public LapValidity Validity { get; } = new LapValidity();

        public SessionClock Clock { get; } = new SessionClock();

        public LapProgress Progress { get; } = new LapProgress();

        public LeaderFinish Leader { get; } = new LeaderFinish();

        public RaceFinish Finish { get; } = new RaceFinish();

        public RaceTarget Target { get; } = new RaceTarget();

        public WheelAverages Averages { get; } = new WheelAverages();

        public TemperatureBands Bands { get; } = new TemperatureBands();

        public ShiftLights Shifts { get; } = new ShiftLights();

        public InputState Inputs { get; } = new InputState();

        public Standings Standings { get; } = new Standings();

        public ClassOpponents ClassOpponents { get; } = new ClassOpponents();

        public EnergyTracker Energy { get; } = new EnergyTracker();

        public DamageHits Hits { get; } = new DamageHits();

        public Penalties Penalties { get; } = new Penalties();

        public StartLights Lights { get; } = new StartLights();

        public PitStopTimer PitStops { get; } = new PitStopTimer();

        public StintTracker Stint { get; } = new StintTracker();

        public SessionResult Result { get; } = new SessionResult();

        public TrackMaps Maps { get; } = new TrackMaps();

        public void Reset()
        {
            session = null;
            completedLaps = 0;
            TimedSessionSeen = false;
            Finish.Reset();
            Laps.ForgetCleanLap();
            Sectors.Reset();
            PitStops.Reset();
            Result.Reset();
        }

        public void Update(PluginManager manager, GameData data, PluginSettings settings, double now)
        {
            Manager = manager;
            Now = now;
            GameName = data?.GameName;
            Status = data?.GameRunning == true ? data.NewData : null;
            var paused = data == null || data.GamePaused || data.GameInMenu;
            Clock.Tick(now, Status != null && !paused);
            Player = Status?.Opponents?.FirstOrDefault(opponent => opponent.IsPlayer);
            FuelMargin = settings.FuelMargin;
            FuelMarginLaps = settings.FuelMarginLaps;
            TeamLinqAvailable = LovelyPlugin.Installed;
            TeamLinqFirst = settings.TeamLinq && TeamLinqAvailable;
            Bands.Update(settings);
            Shifts.Update(manager, Status, data?.GameName);
            Averages.Sample(this, data, now, settings.AverageLaps);
            if (Status == null)
            {
                Stint.Suspend();
                PitStops.Suspend();
                Lights.Reset();
                return;
            }
            Maps.Update(this);
            var lapCompleted = Status.CompletedLaps > completedLaps;
            var newSession = NewSession();
            if (newSession)
            {
                TimedSessionSeen = false;
                HybridSeen = false;
                Laps.Reset(Status, now);
                Sectors.Reset();
                SectorBests.Reset();
                Validity.Reset();
                Clock.Reset();
                Leader.Reset();
                Finish.Reset();
                Target.Reset();
                Averages.Reset();
                Energy.Reset();
                Hits.Reset(now);
                Lights.Reset();
                PitStops.Reset();
                Stint.Reset(Status.CompletedLaps);
                Result.Reset();
            }
            else if (lapCompleted)
            {
                Laps.Complete(now);
            }
            Laps.Update(Status, now);
            if (SessionComputations.TimedSession(this) == true) TimedSessionSeen = true;
            if (!HybridSeen) HybridSeen = VehicleSettings.BatteryPercent(this) > 0;
            Validity.Update(this);
            TrackRace(newSession);
            SectorBests.Update(this);
            Hits.Update(this);
            Penalties.Update(this);
            Lights.Update(this);
            var inPit = Status.IsInPitLane > 0 || Status.IsInPit > 0;
            Laps.TrackCleanLap(Status, inPit, Validity.LastLapInvalid);
            PitStops.Update(Status.IsInPitLane > 0, paused, now);
            Stint.Update(inPit, paused, Status.CompletedLaps, Status.SessionTimeLeft, now);
            Energy.Update(this, lapCompleted, inPit);
            Sectors.Update(Status.CurrentSectorIndex, TimingComputations.LiveDeltaSeconds(this),
                Computed.Seconds(Status.BestLapTime));
            Result.Update(this);
        }

        private void TrackRace(bool newSession)
        {
            var race = SessionComputations.Racing(this);
            var timed = SessionComputations.TimedSession(this);
            Clock.Observe(Status.SessionTimeLeft);
            Progress.Update(this, race, newSession);
            Leader.Update(this, race, timed);
            Finish.Update(this, race, timed);
            Target.Update(this, race, timed);
        }

        private bool NewSession()
        {
            var identity = GameName + "|" + Status.CarId + "|" + Status.TrackId + "|" + Status.SessionTypeName;
            var restarted = identity != session || Status.CompletedLaps < completedLaps;
            session = identity;
            completedLaps = Status.CompletedLaps;
            return restarted;
        }
    }
}
