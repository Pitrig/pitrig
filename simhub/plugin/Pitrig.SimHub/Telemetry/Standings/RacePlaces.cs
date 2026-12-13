using System.Collections.Generic;
using System.Linq;
using GameReaderCommon;

namespace Pitrig.SimHub
{
    internal static class RacePlaces
    {
        public static List<Opponent> Overall(IEnumerable<Opponent> opponents)
        {
            return opponents == null
                ? new List<Opponent>()
                : opponents.Where(car => Standings.Place(car) > 0).OrderBy(Standings.Place).ToList();
        }

        public static List<Opponent> Classmates(IEnumerable<Opponent> opponents, Opponent player)
        {
            return player == null
                ? new List<Opponent>()
                : Overall(opponents).Where(car => car.CarClass == player.CarClass).ToList();
        }

        public static int PlaceIn(List<Opponent> ordered, Opponent car)
        {
            return car == null ? 0 : ordered.IndexOf(car) + 1;
        }

        public static Opponent Neighbour(List<Opponent> ordered, Opponent car, int offset)
        {
            var place = PlaceIn(ordered, car);
            if (place <= 0) return null;
            var index = place - 1 + offset;
            return index >= 0 && index < ordered.Count ? ordered[index] : null;
        }
    }
}
