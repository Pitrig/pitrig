using System;
using System.Collections.Generic;
using System.Linq;

namespace Pitrig.SimHub
{
    internal static class SharedInputs
    {
        public static string Of(InputSnapshot snapshot, KnobPanelView panel, KnobGame game)
        {
            var names = Names(snapshot, panel, game);
            return names.Count == 0 ? null : UiText.KnobsShared(string.Join(", ", names));
        }

        public static string InAnyGame(InputSnapshot snapshot, KnobEngine engine)
        {
            var running = engine.Describe(KnobGames.All[0]).RunningGame;
            if (!string.IsNullOrEmpty(running) && KnobGames.Of(running) == null) return null;
            var games = KnobGames.Of(running) is KnobGame present ? new[] { present } : KnobGames.All;
            return games.Select(game => Of(snapshot, engine.Describe(game), game)).FirstOrDefault(text => text != null);
        }

        private static List<string> Names(InputSnapshot snapshot, KnobPanelView panel, KnobGame game)
        {
            if (!panel.Enabled) return new List<string>();
            var used = new HashSet<string>(snapshot.Ports.SelectMany(port => port.Mapping.Buttons.Keys.Concat(port.Mapping.Positions.Keys)),
                StringComparer.OrdinalIgnoreCase);
            return panel.Knobs.Where(knob => DrivesTheCar(knob, panel, game) && knob.Inputs.Any(used.Contains))
                .Select(knob => KnobLook.Of(knob.Setting).Name).ToList();
        }

        private static bool DrivesTheCar(KnobView knob, KnobPanelView panel, KnobGame game)
        {
            return knob.Setting != null && (knob.HasKeys || panel.Worked && KnobSteps.AwaitsKeys(knob, game));
        }
    }
}
