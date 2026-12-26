using System.Text;

namespace Pitrig.SimHub
{
    internal sealed class DrivenCar
    {
        private const int LongestName = ConfigurationContract.CarIdCapacity - 1;

        public static readonly DrivenCar None = new DrivenCar(string.Empty, string.Empty, string.Empty, false);

        private DrivenCar(string game, string id, string name, bool playing)
        {
            Game = game;
            Id = id;
            Name = name;
            Playing = playing;
        }

        public string Game { get; }

        public string Id { get; }

        public string Name { get; }

        public bool Playing { get; }

        public string Report => "game=" + (Playing ? Game : string.Empty) +
                                "\ncar=" + (Playing ? Id : string.Empty) +
                                "\ncar_name=" + (Playing ? Name : string.Empty) + "\n";

        public DrivenCar Next(string game, string id, string name, bool playing)
        {
            var played = Line(game);
            var same = played == Game;
            var known = same && Playing && string.IsNullOrEmpty(id);
            var car = known ? Id : Line(id);
            var title = known ? Name : Line(name);
            var unchanged = same && playing == Playing && car == Id && title == Name;
            return unchanged ? this : new DrivenCar(played, car, title, playing);
        }

        private static string Line(string text)
        {
            var single = (text ?? string.Empty).Replace('\r', ' ').Replace('\n', ' ').Replace('\t', ' ').Trim();
            return Encoding.UTF8.GetByteCount(single) <= LongestName ? single : string.Empty;
        }
    }
}
