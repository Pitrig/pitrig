namespace Pitrig.SimHub
{
    internal enum KeysState
    {
        Known,
        Missing,
        Unsure,
        Unread
    }

    internal static class KnobKeysState
    {
        public static KeysState Of(KnobView knob, KnobPanelView panel)
        {
            if (knob.GameKeys == null) return KeysState.Unread;
            if (knob.KeysInGame) return KeysState.Known;
            return knob.HasKeys && (panel.GameOpen || panel.InCar) ? KeysState.Unsure : KeysState.Missing;
        }

        public static KeysHelp HelpFor(KnobView knob, KnobGame game)
        {
            if (knob.KeysUnknown && KnobKeys.Complete(knob.GameKeys)) return KeysHelp.Take;
            var writable = game.Bindings != null && game.Bindings.Knows(knob.Setting.Id);
            return writable && !KnobKeys.Complete(knob.GameKeys ?? knob.Keys) ? KeysHelp.Give : KeysHelp.None;
        }

        public static string Told(KeysGiven given)
        {
            switch (given)
            {
                case KeysGiven.Done:
                    return UiText.KnobsGivenDone;
                case KeysGiven.GameRuns:
                    return UiText.KnobsGivenGameRuns;
                case KeysGiven.NoFile:
                    return UiText.KnobsGivenNoFile;
                case KeysGiven.NoFreeKeys:
                    return UiText.KnobsGivenNoFreeKeys;
                default:
                    return UiText.KnobsGivenFailed;
            }
        }
    }
}
