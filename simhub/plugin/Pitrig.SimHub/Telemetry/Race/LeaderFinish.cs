using System;
using System.Linq;
using GameReaderCommon;

namespace Pitrig.SimHub
{
    internal sealed class LeaderFinish
    {
        private const int LeaderPosition = 1;
        private const double HoldSeconds = 1;
        private const double WrapFrom = 0.9;
        private const double WrapTo = 0.1;
        private const double OffsetFrom = 0.1;
        private const double OffsetTo = 0.9;
        private const int PaceLaps = 2;
        private const double Crossing = 0.0001;
        private const double SlowPace = 1.05;

        private readonly JumpFilter leaderLap = new JumpFilter();
        private readonly JumpFilter playerLap = new JumpFilter();

        private string holder;
        private bool holderSeen;
        private string challenger;
        private double challengerSince;
        private double missingSince = double.NaN;
        private double? rawLap;
        private double? rawFraction;
        private double? lastFloor;
        private double? pace;
        private double? lineAt;
        private double? timedLap;
        private double? offset;
        private double? lineCount;
        private double lineLeft;
        private double? changeFinish;
        private double? clockFinish;
        private double? ahead;
        private (double Finish, double LeaderPace, double? OwnPace) basis;
        private double projected;
        private bool active;
        private double finishedAt = double.PositiveInfinity;

        public bool HolderIsPlayer { get; private set; }

        public bool HolderIsCar => holder != null && !HolderIsPlayer;

        public bool Finished { get; private set; }

        public double RawLineAt { get; private set; } = double.NegativeInfinity;

        public double? Target { get; private set; }

        private double? Pace => timedLap > pace / 2 && timedLap < pace ? timedLap : pace;

        public void Reset()
        {
            Take(null);
            holderSeen = false;
            missingSince = double.NaN;
            playerLap.Reset();
            offset = null;
            Finished = false;
            finishedAt = double.PositiveInfinity;
            Target = null;
        }

        public bool FinishedBefore(double at)
        {
            return Finished && finishedAt < at;
        }

        public void Update(TelemetryState state, bool race, bool? timed)
        {
            var progress = state.Progress;
            var clock = state.Clock;
            var now = clock.Seconds;
            if (clock.Jumped) Reset();
            var cars = state.Status.Opponents;
            Follow(cars?.FirstOrDefault(car => car.Position == LeaderPosition), now);
            var leader = HolderIsCar ? cars?.FirstOrDefault(car => car.Id == holder) : null;
            WatchRawLine(leader, now);
            var lap = leaderLap.Update(leader?.CurrentLapHighPrecision, now);
            var best = leader == null ? null : Computed.Seconds(leader.BestLapTime);
            if (best > 0) pace = best;
            var own = playerLap.Update(state.Player?.CurrentLapHighPrecision, now);
            if (own != null && progress.Position > OffsetFrom && progress.Position < OffsetTo)
            {
                offset = Math.Round(own.Value - progress.Progress);
            }
            var started = race && !progress.BeforeStart;
            WatchLine(lap, clock, started && timed == true, now);
            if (progress.Counted) ahead = null;
            Target = started && HolderIsCar ? Estimate(state, lap, timed) : null;
            if (Target == null) active = false;
        }

        private void Follow(Opponent leader, double now)
        {
            if (leader == null)
            {
                challenger = null;
                if (double.IsNaN(missingSince)) missingSince = now;
                if (holder != null && now - missingSince >= HoldSeconds) Take(null);
                return;
            }
            missingSince = double.NaN;
            if (leader.Id == holder)
            {
                challenger = null;
                return;
            }
            if (holderSeen && leader.Id != challenger)
            {
                challenger = leader.Id;
                challengerSince = now;
                return;
            }
            if (!holderSeen || now - challengerSince >= HoldSeconds) Take(leader);
        }

        private void Take(Opponent leader)
        {
            holder = leader?.Id;
            holderSeen |= leader != null;
            HolderIsPlayer = leader?.IsPlayer == true;
            challenger = null;
            leaderLap.Reset();
            rawLap = null;
            rawFraction = null;
            lastFloor = null;
            pace = null;
            lineAt = null;
            timedLap = null;
            lineCount = null;
            changeFinish = null;
            clockFinish = null;
            ahead = null;
            active = false;
            RawLineAt = double.NegativeInfinity;
        }

        private void WatchRawLine(Opponent leader, double now)
        {
            if (leader == null) return;
            var lap = leader.CurrentLapHighPrecision;
            var fraction = Fraction(leader.TrackPositionPercent);
            var rose = lap.HasValue && rawLap.HasValue && Math.Floor(lap.Value) > Math.Floor(rawLap.Value);
            var wrapped = fraction.HasValue && rawFraction.HasValue && rawFraction.Value > WrapFrom && fraction.Value < WrapTo;
            if (rose || wrapped) RawLineAt = now;
            if (lap.HasValue) rawLap = lap;
            if (fraction.HasValue) rawFraction = fraction;
        }

        private void WatchLine(double? lap, SessionClock clock, bool started, double now)
        {
            if (lap == null) return;
            var floor = Math.Floor(lap.Value);
            var rose = lastFloor != null && floor > lastFloor.Value;
            lastFloor = floor;
            if (!rose) return;
            if (lineAt != null) timedLap = Math.Min(timedLap ?? double.MaxValue, now - lineAt.Value);
            lineAt = now;
            if (clock.Left > 0)
            {
                lineCount = floor;
                lineLeft = clock.Left;
                changeFinish = null;
            }
            else if (started && !Finished)
            {
                Finished = true;
                finishedAt = now;
            }
        }

        private double? Estimate(TelemetryState state, double? lap, bool? timed)
        {
            var progress = state.Progress;
            var lapPace = Pace;
            if (lap == null || offset == null || !(lapPace > 0) || Math.Floor(lap.Value - offset.Value) < PaceLaps) return null;
            var finish = timed == true
                ? ClockFinish(lap.Value, lapPace.Value, state.Clock)
                : timed == false ? LapFinish(state) : null;
            if (finish == null) return null;
            var current = (finish.Value, lapPace.Value, OwnPace(state));
            var fresh = !active || ahead == null;
            var done = progress.Counted && progress.Position > WrapFrom ? progress.Count : progress.Progress;
            if (fresh) ahead = Math.Floor(lap.Value - offset.Value - done);
            if (fresh || !current.Equals(basis)) projected = Project(done, finish.Value - lap.Value, current);
            basis = current;
            active = true;
            var lapsAhead = timed == true ? ahead.Value : Math.Max(ahead.Value, 0);
            var byLaps = finish.Value - offset.Value - lapsAhead;
            return Math.Max(Math.Min(byLaps, projected), progress.Count + 1);
        }

        private double? ClockFinish(double lap, double lapPace, SessionClock clock)
        {
            if (clock.Left > 0) clockFinish = null;
            else if (clockFinish == null) clockFinish = Math.Floor(lap) + 1;
            if (lineCount == null && changeFinish == null && clock.Left > 0)
            {
                changeFinish = Math.Ceiling(lap + clock.Left / lapPace);
            }
            return clockFinish ?? (lineCount + Math.Ceiling(lineLeft / lapPace) ?? changeFinish);
        }

        private double? LapFinish(TelemetryState state)
        {
            var total = SessionComputations.TotalLaps(state.Status);
            return total > 0 ? total + offset : null;
        }

        private static double Project(double done, double leaderLeft, (double Finish, double LeaderPace, double? OwnPace) paces)
        {
            if (!(paces.OwnPace > 0)) return double.PositiveInfinity;
            return Math.Ceiling(done + leaderLeft * paces.LeaderPace / paces.OwnPace.Value - Crossing);
        }

        private static double? OwnPace(TelemetryState state)
        {
            var allTime = Computed.Seconds(state.Status.AllTimeBest);
            var own = state.Progress.Count <= RaceTarget.SlowStartLaps ? null : TimingComputations.LapSeconds(state);
            return own == null || own > allTime * SlowPace ? allTime : own;
        }

        private static double? Fraction(double? raw)
        {
            if (raw == null || double.IsNaN(raw.Value) || raw.Value > 1) return null;
            return Math.Max(raw.Value, 0);
        }
    }
}
