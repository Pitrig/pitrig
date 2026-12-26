using System;

namespace Pitrig.SimHub
{
    internal sealed class KnobDriver
    {
        private const double WarmMs = 1000;
        private const double ConfirmMs = 120;
        private const double SeriesAnswerMs = 250;
        private const double SingleAnswerMs = 500;
        private const double SettleMs = 50;
        private const double Unmeasured = 0.05;
        private const int MaximumFailures = 2;
        private const int MaximumPresses = 200;
        private const int MaximumReversals = 4;
        private const int FreshReadings = 2;

        private readonly KeyPace pace;
        private KnobReading reading = new KnobReading();
        private double? unit;
        private double? measured;
        private double? liveSince;
        private double? seen;
        private double seenAt;
        private double releasedAt;
        private double? expected;
        private double before;
        private int way;
        private int series;
        private int presses;
        private int reversals;
        private int failures;
        private int readings;
        private bool crossed;
        private bool ends;
        private bool doubt;
        private bool upWorks;
        private bool downWorks;

        public KnobDriver(KeyPace pace)
        {
            this.pace = pace;
        }

        public double? Target { get; private set; }

        public KnobPhase Phase { get; private set; }

        public bool Single { get; private set; }

        public bool Pending => Target != null && !Finished;

        public bool Worked => Phase == KnobPhase.Reached && (upWorks || downWorks);

        public bool Misled => Phase == KnobPhase.WrongWay || Phase == KnobPhase.Stuck && !upWorks && !downWorks && AtEdge;

        private bool AtEdge => !reading.Wraps && (reading.Level <= 0 || reading.Level >= reading.Top);

        private bool Finished =>
            Phase == KnobPhase.Reached || Phase == KnobPhase.Limit || Phase == KnobPhase.Stuck || Phase == KnobPhase.WrongWay;

        public void Turn(double target)
        {
            Target = target;
            failures = 0;
            presses = 0;
            reversals = 0;
            Phase = KnobPhase.Waiting;
        }

        public void Forget()
        {
            Target = null;
            Phase = KnobPhase.Idle;
        }

        public void ForgetKeys()
        {
            upWorks = false;
            downWorks = false;
            ends = false;
        }

        public void ChangeCar()
        {
            Forget();
            liveSince = null;
            measured = null;
            expected = null;
            ends = false;
            doubt = false;
        }

        public void Released(double now)
        {
            releasedAt = now;
            readings = 0;
        }

        public void See(double now, KnobReading current)
        {
            reading = current;
            readings += 1;
            liveSince = current.Live && current.Level != null ? liveSince ?? now : null;
            if (KnobReading.Same(current.Level, seen)) return;
            seen = current.Level;
            seenAt = now;
            if (Finished) Forget();
        }

        public bool Warm(double now)
        {
            return now - liveSince >= WarmMs;
        }

        public int Step(double now, bool inFront)
        {
            if (!Pending) return 0;
            if (!reading.Live) return Rest(KnobPhase.Waiting);
            if (!(reading.Level is double level)) return Rest(KnobPhase.Missing);
            if (!Warm(now)) return Rest(KnobPhase.Waiting);
            if (!inFront) return Rest(KnobPhase.Away);
            unit = reading.Unit ?? measured;
            var goal = Goal(level);
            if (expected != null && (Single || There(expected.Value, goal) || Alone(Way(expected.Value, goal))))
            {
                if (!Answered(now, level) || Finished) return 0;
            }
            if (expected == null && There(level, goal)) return Rest(KnobPhase.Reached);
            if (reversals == MaximumReversals) return Rest(KnobPhase.Limit);
            return presses == MaximumPresses ? Rest(KnobPhase.Stuck) : Press(now, expected ?? level, goal);
        }

        private double Goal(double level)
        {
            return reading.Top >= level ? Math.Min(Target.Value, reading.Top.Value) : Target.Value;
        }

        private bool There(double level, double goal)
        {
            return Math.Abs(goal - level) <= (unit ?? 2 * Unmeasured) / 2 + KnobReading.SameLevel;
        }

        private bool Alone(int next)
        {
            return unit == null || doubt || !(next > 0 ? upWorks : downWorks);
        }

        private bool Answered(double now, double level)
        {
            if (readings < FreshReadings) return false;
            var waited = now - releasedAt;
            var still = Math.Min(waited, now - seenAt);
            if (crossed && KnobReading.Same(level, before) && waited >= SeriesAnswerMs)
            {
                ends = true;
            }
            else if (!Single)
            {
                var arrived = Math.Abs(level - expected.Value) < unit / 2;
                if (arrived ? waited < ConfirmMs : still < SeriesAnswerMs) return false;
                if (arrived) pace.Kept(series);
                else doubt = true;
            }
            else if (KnobReading.Same(level, before))
            {
                if (waited < SingleAnswerMs) return false;
                failures += 1;
                if (failures == MaximumFailures)
                {
                    Phase = upWorks || downWorks ? KnobPhase.Limit : KnobPhase.Stuck;
                    doubt = false;
                }
            }
            else
            {
                if (still < SettleMs) return false;
                Learn(level);
            }
            expected = null;
            return true;
        }

        private void Learn(double level)
        {
            failures = 0;
            if (!crossed && Math.Sign(level - before) != way)
            {
                Phase = KnobPhase.WrongWay;
                ForgetKeys();
                return;
            }
            if (way > 0) upWorks = true;
            else downWorks = true;
            if (reading.Unit == null) measured = Math.Abs(level - before);
            if (doubt) pace.Lost();
            doubt = false;
        }

        private int Press(double now, double from, double goal)
        {
            var next = Way(from, goal);
            if (presses > 0 && next != way) reversals += 1;
            if (expected == null || next != way)
            {
                before = from;
                series = 0;
                crossed = false;
            }
            way = next;
            Single = Alone(way);
            expected = Next(from);
            Released(now);
            series += 1;
            presses += 1;
            Phase = KnobPhase.Turning;
            return way;
        }

        private double Next(double from)
        {
            var next = from + way * (unit ?? 0);
            if (!reading.Wraps || !(reading.Top is double top) || next >= 0 && next <= top) return next;
            crossed = true;
            before = from;
            return way > 0 ? 0 : top;
        }

        private int Way(double from, double goal)
        {
            var distance = goal - from;
            var around = reading.Wraps && !ends && 2 * Math.Abs(distance) > reading.Top + 1;
            return around ? -Math.Sign(distance) : Math.Sign(distance);
        }

        private int Rest(KnobPhase phase)
        {
            Phase = phase;
            expected = null;
            return 0;
        }
    }
}
