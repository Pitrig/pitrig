using System;
using SimHub.Plugins;

namespace Pitrig.SimHub
{
    internal sealed class KnobChannel
    {
        private const int AnchorDigits = 1;
        private const int MaximumSwaps = 2;

        private readonly object gate = new object();
        private readonly KnobScale scale;
        private readonly GameWindow window;
        private readonly KeyPace pace;
        private readonly KeyHand hand = new KeyHand();
        private readonly KnobDriver driver;
        private readonly DriveOut driveOut = new DriveOut();
        private KnobReading reading = new KnobReading();
        private KnobKeys keys;
        private string car;
        private bool driving;
        private int swaps;
        private bool reversed;

        public KnobChannel(Knob knob, CarSetting setting, KnobScale scale, KeyPace pace, GameWindow window)
        {
            Knob = knob;
            Setting = setting;
            this.scale = scale;
            this.pace = pace;
            this.window = window;
            driver = new KnobDriver(pace);
        }

        public Knob Knob { get; }

        public CarSetting Setting { get; }

        public bool Pending
        {
            get
            {
                lock (gate) return driver.Pending;
            }
        }

        public bool Worked
        {
            get
            {
                lock (gate) return driver.Worked;
            }
        }

        public void Describe(KnobView view)
        {
            lock (gate)
            {
                view.Level = reading.Level;
                view.Top = reading.Top;
                view.Phase = driver.Phase;
                view.First = First();
            }
        }

        public void Join(string drivenCar)
        {
            car = drivenCar;
            driveOut.Join();
        }

        public void Use(KnobKeys next)
        {
            lock (gate)
            {
                if (KnobKeys.Same(keys, next)) return;
                keys = next;
                swaps = 0;
                reversed = false;
                driver.ForgetKeys();
                if (!KnobKeys.Complete(keys)) driver.Forget();
            }
        }

        public bool Read(PluginManager manager, KnobMoment moment)
        {
            var level = moment.Playing ? Setting.Level(manager) : null;
            var next = new KnobReading
            {
                Live = moment.Live,
                Level = level,
                Top = level == null ? null : Setting.Top(manager),
                Unit = Setting.Measured ? (double?)null : CarSetting.WholeStep,
                Wraps = Setting.Wraps
            };
            lock (gate)
            {
                if (moment.Car != null && moment.Car != car) ChangeCar(moment.Car);
                reading = next;
                driver.See(moment.At, next);
                driving = driver.Warm(moment.At);
                return driveOut.Happens(next, moment, driving);
            }
        }

        public bool Turn()
        {
            lock (gate)
            {
                if (!KnobKeys.Complete(keys) || Knob.Position < 1) return false;
                if (!(Goal() is double goal)) return Anchor();
                swaps = 0;
                driver.Turn(goal);
                return false;
            }
        }

        public void Aim()
        {
            lock (gate)
            {
                if (driver.Pending) Turn();
                else if (driver.Target != Goal()) driver.Forget();
            }
        }

        public KnobKeys TakeSwapped()
        {
            lock (gate)
            {
                if (!reversed || driver.Phase != KnobPhase.Reached && driver.Phase != KnobPhase.Limit) return null;
                reversed = false;
                return keys;
            }
        }

        public bool Tick(double now)
        {
            if (hand.Update(now))
            {
                lock (gate) driver.Released(now);
            }
            if (hand.Holding || !hand.Ready(now, pace.HoldMs)) return true;
            if (!Pending) return false;
            var inFront = window.InFront;
            int key;
            double hold;
            lock (gate)
            {
                var way = driver.Step(now, inFront);
                if (driver.Misled && swaps < MaximumSwaps) Swap();
                if (way == 0) return driver.Phase == KnobPhase.Turning;
                key = way > 0 ? keys.Up : keys.Down;
                hold = driver.Single ? KeyPace.CarefulMs : pace.HoldMs;
            }
            hand.Press(key, now, hold);
            return true;
        }

        public bool Release(double now)
        {
            return hand.Release(now);
        }

        private void ChangeCar(string next)
        {
            var first = car == null;
            car = next;
            if (first) return;
            driveOut.ChangeCar();
            driver.ChangeCar();
        }

        private void Swap()
        {
            swaps += 1;
            reversed = !reversed;
            keys = keys.Reversed();
            driver.ForgetKeys();
            driver.Turn(driver.Target.Value);
        }

        private double? Goal()
        {
            return Knob.Position < 1 ? null : First() + (Knob.Position - 1) * Setting.Step;
        }

        private double? First()
        {
            if (!Setting.Measured) return scale.First;
            return car != null && scale.Cars.TryGetValue(car, out var first) ? first : (double?)null;
        }

        private bool Anchor()
        {
            if (!driving || car == null || !(reading.Level is double level)) return false;
            scale.Cars[car] = Math.Round(level - (Knob.Position - 1) * Setting.Step, AnchorDigits);
            return true;
        }
    }
}
