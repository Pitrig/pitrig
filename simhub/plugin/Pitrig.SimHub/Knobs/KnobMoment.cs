using GameReaderCommon;

namespace Pitrig.SimHub
{
    internal sealed class KnobMoment
    {
        public const double GoneMs = 1000;

        private double knownAt = double.NegativeInfinity;

        public double At { get; private set; }

        public string Car { get; private set; }

        public bool Playing { get; private set; }

        public bool Live { get; private set; }

        public bool InMenu { get; private set; }

        public bool Driven { get; private set; }

        public KnobMoment Next(GameData data, double now)
        {
            var status = data != null && data.GameRunning ? data.NewData : null;
            var playing = status != null;
            var named = !string.IsNullOrEmpty(status?.CarId);
            var known = named ? now : knownAt;
            var car = named ? status.CarId : now - known < GoneMs ? Car : null;
            var live = playing && !data.GamePaused && !data.GameInMenu && !data.GameReplay && !status.Spectating;
            return new KnobMoment
            {
                knownAt = known,
                At = now,
                Car = car,
                Playing = playing,
                Live = live,
                InMenu = playing && data.GameInMenu,
                Driven = live || Driven && car == Car
            };
        }
    }
}
