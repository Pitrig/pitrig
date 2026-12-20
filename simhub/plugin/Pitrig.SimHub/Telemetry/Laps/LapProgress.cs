using System;

namespace Pitrig.SimHub
{
    internal sealed class LapProgress
    {
        private const double TimerAtZero = 0.05;
        private const double MovingKmh = 5;
        private const double WrapFrom = 0.9;
        private const double WrapTo = 0.1;
        private const double TimerRestart = 1;
        private const double SameCrossing = 1;
        private const double OwnTimerAfterStart = 1;
        private const double FirstHalf = 0.5;

        private int? count;
        private bool zeroSeen;
        private double offset;
        private bool lap1Untrusted;

        public int Count => count ?? 0;

        public double Position { get; private set; }

        public double Timer { get; private set; }

        public double Progress { get; private set; }

        public bool BeforeStart { get; private set; }

        public bool StartSeen { get; private set; }

        public bool TimerTrusted { get; private set; }

        public bool Counted { get; private set; }

        public double LineAt { get; private set; } = double.NegativeInfinity;

        public double CrossingStart { get; private set; } = double.NegativeInfinity;

        public double Elapsed => Math.Max(Timer - offset, 0);

        public void Update(TelemetryState state, bool race, bool newSession)
        {
            var status = state.Status;
            var now = state.Clock.Seconds;
            var laps = status.CompletedLaps;
            var at = Sanitised(status.TrackPositionPercent, newSession ? 0 : Position);
            var timer = status.CurrentLapTime.TotalSeconds;
            var moving = status.SpeedKmh > MovingKmh;
            var inPit = status.IsInPitLane > 0 || status.IsInPit > 0;
            if (newSession) Restart(race && laps == 0, moving && !inPit && timer > TimerAtZero);
            else Line(at, timer, now);
            if (race && laps == 0 && timer < TimerAtZero && !moving) Arm();
            WatchStart(timer);
            Counted = count != null && laps > count.Value;
            if (Counted) LineCounted(now);
            if (BeforeStart && (laps > 0 || StartSeen && !inPit && moving && at < FirstHalf)) Clear(laps, timer, now);
            count = laps;
            Position = at;
            Timer = timer;
            Progress = laps + (BeforeStart ? at - 1 : at);
            TimerTrusted = !state.Laps.TimerStale && !BeforeStart && !lap1Untrusted;
        }

        private void Restart(bool grid, bool started)
        {
            count = null;
            zeroSeen = false;
            offset = 0;
            StartSeen = false;
            LineAt = double.NegativeInfinity;
            CrossingStart = double.NegativeInfinity;
            BeforeStart = grid && !started;
            lap1Untrusted = grid && started;
        }

        private void Line(double at, double timer, double now)
        {
            var wrapped = Position > WrapFrom && at < WrapTo;
            var restarted = timer + TimerRestart < Timer;
            if (!wrapped && !restarted || now - LineAt <= SameCrossing) return;
            LineAt = now;
            if (!BeforeStart) offset = 0;
        }

        private void Arm()
        {
            BeforeStart = true;
            StartSeen = false;
            zeroSeen = false;
        }

        private void WatchStart(double timer)
        {
            if (!BeforeStart || StartSeen) return;
            if (timer <= TimerAtZero) zeroSeen = true;
            else if (zeroSeen) StartSeen = true;
        }

        private void LineCounted(double now)
        {
            var sinceLine = now - LineAt;
            CrossingStart = sinceLine >= 0 && sinceLine <= SameCrossing ? LineAt : now;
            offset = 0;
            lap1Untrusted = false;
        }

        private void Clear(int laps, double timer, double now)
        {
            BeforeStart = false;
            if (laps > 0) return;
            if (now - LineAt <= SameCrossing) offset = timer > OwnTimerAfterStart ? timer : 0;
            else lap1Untrusted = true;
        }

        private static double Sanitised(double raw, double previous)
        {
            if (double.IsNaN(raw) || raw > 1) return previous;
            return Math.Max(raw, 0);
        }
    }
}
