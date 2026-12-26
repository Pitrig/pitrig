namespace Pitrig.SimHub
{
    internal sealed class KnobState
    {
        private KnobState(Tone tone, string text)
        {
            Tone = tone;
            Text = text;
        }

        public Tone Tone { get; }

        public string Text { get; }

        public static KnobState Of(KnobView view, KnobPanelView panel)
        {
            var inCar = panel.InCar;
            if (view.Setting == null) return new KnobState(Tone.Idle, UiText.KnobsStatesUnset);
            if (!view.HasKeys) return new KnobState(Tone.Waiting, UiText.KnobsStatesNoKeys);
            if (view.KeysUnknown && !inCar && !panel.GameOpen) return new KnobState(Tone.Waiting, UiText.KnobsStatesUnknownKeys);
            if (inCar && view.Level == null) return new KnobState(Tone.Idle, UiText.KnobsStatesMissing);
            switch (view.Phase)
            {
                case KnobPhase.Turning:
                    return new KnobState(Tone.Waiting, UiText.KnobsStatesTurning);
                case KnobPhase.Away:
                    return new KnobState(Tone.Waiting, UiText.KnobsStatesAway);
                case KnobPhase.Waiting:
                    return new KnobState(Tone.Waiting, UiText.KnobsStatesWaiting);
                case KnobPhase.Missing:
                    return new KnobState(Tone.Idle, UiText.KnobsStatesMissing);
                case KnobPhase.Limit:
                    return new KnobState(Tone.Elsewhere, UiText.KnobsStatesLimit);
                case KnobPhase.Stuck:
                case KnobPhase.WrongWay:
                    return new KnobState(Tone.Problem, view.KeysUnknown ? UiText.KnobsStatesUnknownKeys : UiText.KnobsStatesStuck);
                default:
                    return Resting(view, inCar);
            }
        }

        private static KnobState Resting(KnobView view, bool inCar)
        {
            if (!view.Heard) return new KnobState(Tone.Idle, UiText.KnobsStatesTurnOnce);
            if (!inCar) return new KnobState(Tone.Idle, UiText.KnobsStatesReady);
            return view.LevelPosition() == view.Position
                ? new KnobState(Tone.Good, UiText.KnobsStatesSet)
                : new KnobState(Tone.Idle, UiText.KnobsStatesDifferent);
        }
    }
}
