namespace Pitrig.SimHub
{
    internal static class GameNames
    {
        public static string Full(string game)
        {
            return KnobGames.Of(game)?.Title ?? Short(game);
        }

        public static string Short(string game)
        {
            return TelemetryCatalog.GameLabels.TryGetValue(game, out var label) ? label : game;
        }
    }
}
