using System.Collections.Generic;
using System.Linq;

namespace Pitrig.SimHub
{
    internal enum KnobStep
    {
        Enable,
        Add,
        Choose,
        Keys,
        Try,
        Working
    }

    internal enum KeysHelp
    {
        None,
        Give,
        Take
    }

    internal sealed class KnobSteps
    {
        public IReadOnlyList<bool> Done { get; private set; }

        public KnobStep Present { get; private set; }

        public KnobView Knob { get; private set; }

        public KeysHelp Help { get; private set; }

        public static KnobSteps Of(KnobPanelView panel, KnobGame game, string chosen)
        {
            var knob = panel.Knobs.FirstOrDefault(item => item.Id == (panel.Learning ?? chosen));
            var again = panel.Learning != null && knob != null;
            var set = knob?.Setting != null;
            var known = set ? KnobKeysState.Of(knob, panel) : KeysState.Missing;
            var passed = new[] { panel.Enabled, knob != null && !again, set, set && knob.HasKeys && known != KeysState.Missing };
            var works = panel.Worked && panel.Knobs.Any(item => item.Setting != null && (item.HasKeys || AwaitsKeys(item, game)));
            var present = works ? KnobStep.Working : (KnobStep)passed.TakeWhile(step => step).Count();
            return new KnobSteps
            {
                Done = new[] { panel.Enabled, knob != null, set, known == KeysState.Known, false },
                Present = present,
                Knob = knob,
                Help = present == KnobStep.Keys ? KnobKeysState.HelpFor(knob, game) : KeysHelp.None
            };
        }

        public static bool AwaitsKeys(KnobView knob, KnobGame game)
        {
            return game.Bindings != null && knob.GameKeys == null;
        }
    }
}
