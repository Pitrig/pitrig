using System;
using GameReaderCommon;

namespace Pitrig.SimHub
{
    internal sealed class LapTimes
    {
        private const double TimerJumpMs = 1000;

        private TimeSpan lastLap;
        private TimeSpan bestLap;
        private TimeSpan timer;
        private double timerAt;
        private bool touchedPit;
        private bool timerWasStale;

        public double? CompletedAt { get; private set; }

        public bool TimerStale { get; private set; }

        public double? PreviousBestSeconds { get; private set; }

        public double? CleanLapSeconds { get; private set; }

        public void ForgetCleanLap()
        {
            CleanLapSeconds = null;
        }

        public void Reset(StatusDataBase status, double now)
        {
            CleanLapSeconds = null;
            CompletedAt = null;
            TimerStale = false;
            PreviousBestSeconds = null;
            bestLap = status.BestLapTime;
            timer = status.CurrentLapTime;
            timerAt = now;
            lastLap = status.LastLapTime;
            touchedPit = true;
            timerWasStale = false;
        }

        public void Complete(double now)
        {
            CompletedAt = now;
        }

        public void Update(StatusDataBase status, double now)
        {
            TrackTimer(status, now);
            TrackBest(status);
        }

        public void TrackCleanLap(StatusDataBase status, bool inPit, bool? lastLapInvalid)
        {
            if (inPit) touchedPit = true;
            if (TimerStale) timerWasStale = true;
            if (status.LastLapTime == lastLap) return;
            if (!touchedPit && !timerWasStale && lastLapInvalid != true)
            {
                CleanLapSeconds = Computed.Seconds(status.LastLapTime) ?? CleanLapSeconds;
            }
            lastLap = status.LastLapTime;
            touchedPit = inPit;
            timerWasStale = TimerStale;
        }

        private void TrackTimer(StatusDataBase status, double now)
        {
            var current = status.CurrentLapTime;
            var startedAhead = timer <= TimeSpan.Zero && current.TotalMilliseconds > now - timerAt + TimerJumpMs;
            if (current <= TimeSpan.Zero || current < timer) TimerStale = false;
            else if (startedAhead) TimerStale = true;
            timer = current;
            timerAt = now;
        }

        private void TrackBest(StatusDataBase status)
        {
            var best = status.BestLapTime;
            if (best == bestLap) return;
            if (bestLap > TimeSpan.Zero && best > TimeSpan.Zero && best < bestLap)
            {
                PreviousBestSeconds = Computed.Seconds(bestLap);
            }
            bestLap = best;
        }
    }
}
