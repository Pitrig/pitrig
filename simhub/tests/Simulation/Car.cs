using System;

namespace Pitrig.SimHub.Tests
{
    internal sealed class Car
    {
        private const double Crossing = 1e-9;

        public Car(string id, double lapSeconds, bool player = false, string carClass = "GT3")
        {
            Id = id;
            LapSeconds = lapSeconds;
            IsPlayer = player;
            CarClass = carClass;
        }

        public string Id { get; }

        public double LapSeconds { get; }

        public bool IsPlayer { get; }

        public string CarClass { get; }

        public double FirstLapSeconds { get; set; }

        public double? Finish { get; set; }

        private double FirstLap => FirstLapSeconds > 0 ? FirstLapSeconds : LapSeconds;

        public double Unbounded(double seconds)
        {
            if (seconds <= 0) return 0;
            return seconds <= FirstLap ? seconds / FirstLap : 1 + (seconds - FirstLap) / LapSeconds;
        }

        public double SecondsAt(double distance)
        {
            return distance <= 1 ? distance * FirstLap : FirstLap + (distance - 1) * LapSeconds;
        }

        public double Distance(double seconds) => Math.Min(Unbounded(seconds), Finish ?? double.MaxValue);

        public bool Finished(double seconds) => Finish != null && Unbounded(seconds) >= Finish.Value;

        public int Laps(double seconds) => (int)Math.Floor(Distance(seconds) + Crossing);

        public double Fraction(double seconds) => Math.Max(Distance(seconds) - Laps(seconds), 0);

        public double LapTimer(double seconds) => Finished(seconds) ? 0 : Math.Max(seconds - SecondsAt(Laps(seconds)), 0);

        public double LastLap(double seconds)
        {
            var laps = Laps(seconds);
            if (laps < 1) return 0;
            return laps == 1 ? FirstLap : LapSeconds;
        }

        public double BestLap(double seconds)
        {
            var laps = Laps(seconds);
            if (laps < 1) return 0;
            return laps == 1 ? FirstLap : Math.Min(FirstLap, LapSeconds);
        }
    }
}
