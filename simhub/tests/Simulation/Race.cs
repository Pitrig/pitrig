using System;
using System.Collections.Generic;
using System.Linq;
using GameReaderCommon;
using SimHub.Plugins;

namespace Pitrig.SimHub.Tests
{
    internal sealed class Race
    {
        private const string FuelPerLapProperty = "DataCorePlugin.Computed.Fuel_LitersPerLap";
        private const double Crossing = 1e-9;
        private const double MovingKmh = 150;
        private readonly List<Car> cars;
        private long frame = -1;

        public Race(IEnumerable<Car> cars, double sessionSeconds = 0, int totalLaps = 0)
        {
            this.cars = cars.ToList();
            SessionSeconds = sessionSeconds;
            TotalLaps = totalLaps;
            Plan();
        }

        public double SessionSeconds { get; }

        public int TotalLaps { get; }

        public string Game { get; set; } = TelemetryCatalog.GameAcc;

        public string SessionType { get; set; } = "RACE";

        public double FuelPerLap { get; set; } = 2.5;

        public double StartFuel { get; set; } = 100;

        public double AllTimeBest { get; set; }

        public bool PerLapFromStart { get; set; }

        public double FrameSeconds { get; set; } = 0.1;

        public double GridSeconds { get; set; }

        public bool Rolling { get; set; }

        public double GreenSeconds { get; set; }

        public (double From, double To) PitLane { get; set; }

        public bool Leaderboard { get; set; } = true;

        public double FlagSeconds { get; private set; } = double.PositiveInfinity;

        public double Seconds => Math.Max(frame - GridFrames, 0) * FrameSeconds;

        public bool Green => OnGrid && Rolling && Wait <= GreenSeconds;

        private long GridFrames => (long)Math.Round(GridSeconds / FrameSeconds);

        private bool OnGrid => frame < GridFrames;

        private double Wait => Math.Max(GridFrames - frame, 0) * FrameSeconds;

        private double Clock => Math.Max(frame, 0) * FrameSeconds;

        public TelemetryState State { get; } = new TelemetryState();

        public PluginManager Manager { get; } = new PluginManager();

        public PluginSettings Settings { get; } = new PluginSettings { FuelMargin = 0, FuelMarginLaps = 0 };

        public Car Player => cars.Single(car => car.IsPlayer);

        public object Raw(FieldComputation computation) => Computed.Evaluate(State, computation);

        public double? Value(FieldComputation computation) => Computed.Number(Raw(computation));

        public string Text(FieldComputation computation) => Raw(computation) as string;

        public void RunGrid(Action each)
        {
            while (frame + 1 < GridFrames)
            {
                Frame();
                each();
            }
        }

        public void RunTo(Car car, double distance)
        {
            do Frame();
            while (car.Distance(Seconds) < distance && !car.Finished(Seconds));
        }

        public void RunUntil(double seconds, Action each = null)
        {
            do
            {
                Frame();
                each?.Invoke();
            }
            while (Seconds < seconds);
        }

        public void Close()
        {
            frame++;
            State.Update(Manager, new GameData { GameName = Game }, Settings, Clock * 1000);
        }

        private void Plan()
        {
            if (SessionSeconds > 0)
            {
                var leader = cars.OrderByDescending(car => car.Unbounded(SessionSeconds)).First();
                FlagSeconds = leader.SecondsAt(Math.Floor(leader.Unbounded(SessionSeconds) + Crossing) + 1);
            }
            else if (TotalLaps > 0)
            {
                FlagSeconds = cars.Min(car => car.SecondsAt(TotalLaps));
            }
            else
            {
                return;
            }
            foreach (var car in cars) car.Finish = Math.Ceiling(car.Unbounded(FlagSeconds) - Crossing);
        }

        private void Frame()
        {
            frame++;
            State.Update(Manager, Data(), Settings, Clock * 1000);
        }

        private GameData Data()
        {
            var player = Player;
            var now = Seconds;
            var laps = player.Laps(now);
            var status = new StatusDataBase
            {
                CarId = "car",
                TrackId = "track",
                TrackCode = "track",
                TrackName = "Track",
                TrackLength = 4000,
                SessionTypeName = SessionType,
                SessionTimeLeft = TimeSpan.FromSeconds(SessionSeconds > 0 ? Math.Max(SessionSeconds - now, 0) + Wait : 0),
                TotalLaps = TotalLaps,
                CompletedLaps = laps,
                TrackPositionPercent = Position(player, now),
                CurrentLapTime = TimeSpan.FromSeconds(Timer(player, now)),
                LastLapTime = TimeSpan.FromSeconds(player.LastLap(now)),
                BestLapTime = TimeSpan.FromSeconds(player.BestLap(now)),
                AllTimeBest = TimeSpan.FromSeconds(AllTimeBest),
                SpeedKmh = Speed(player, now),
                Rpms = 6000,
                MaxRpm = 8000,
                Gear = "4",
                Fuel = StartFuel - FuelPerLap * player.Distance(now),
                MaxFuel = 120,
                IsInPitLane = now >= PitLane.From && now < PitLane.To ? 1 : 0,
                Flag_Checkered = now >= FlagSeconds ? 1 : 0,
                Opponents = Leaderboard ? Opponents(now) : new List<Opponent>()
            };
            Manager.Properties[FuelPerLapProperty] = laps >= 1 || PerLapFromStart ? FuelPerLap : 0;
            return new GameData { GameName = Game, GameRunning = true, NewData = status };
        }

        private double Speed(Car car, double now) => OnGrid && !Rolling || car.Finished(now) ? 0 : MovingKmh;

        private double Position(Car car, double now) => OnGrid && Rolling ? 1 - Wait / car.SecondsAt(1) : car.Fraction(now);

        private double Timer(Car car, double now)
        {
            if (!OnGrid) return car.LapTimer(now);
            return Green ? Clock : 0;
        }

        private Dictionary<Car, int> ClassPlacesAtTheLine(double now)
        {
            return cars.OrderByDescending(car => car.Laps(now))
                .ThenBy(car => car.SecondsAt(car.Laps(now)))
                .ThenBy(car => cars.IndexOf(car))
                .GroupBy(car => car.CarClass)
                .SelectMany(group => group.Select((car, index) => (car, place: index + 1)))
                .ToDictionary(entry => entry.car, entry => entry.place);
        }

        private List<Opponent> Opponents(double now)
        {
            var atTheLine = ClassPlacesAtTheLine(now);
            return cars.Select((car, grid) => (car, grid))
                .OrderByDescending(entry => entry.car.Distance(now))
                .ThenBy(entry => entry.car.SecondsAt(entry.car.Distance(now)))
                .ThenBy(entry => entry.grid)
                .Select((entry, index) => new Opponent
                {
                    Id = entry.car.Id,
                    Name = entry.car.Id,
                    CarName = "Car",
                    CarClass = entry.car.CarClass,
                    IsPlayer = entry.car.IsPlayer,
                    IsConnected = true,
                    IsCarInGarage = false,
                    Position = index + 1,
                    PositionInClass = atTheLine[entry.car],
                    LivePosition = index + 1,
                    StartPosition = entry.grid + 1,
                    CurrentLap = entry.car.Laps(now) + 1,
                    CurrentLapHighPrecision = entry.car.Distance(now) + 1,
                    TrackPositionPercent = Position(entry.car, now),
                    LastLapTime = TimeSpan.FromSeconds(entry.car.LastLap(now)),
                    BestLapTime = TimeSpan.FromSeconds(entry.car.BestLap(now)),
                    Speed = Speed(entry.car, now)
                })
                .ToList();
        }
    }
}
