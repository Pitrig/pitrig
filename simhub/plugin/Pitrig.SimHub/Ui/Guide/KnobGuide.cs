using System;
using System.Windows;
using System.Windows.Controls;
using SimHub.Plugins.Styles;

namespace Pitrig.SimHub
{
    internal sealed class KnobGuide
    {
        private const double TitleSize = 17;
        private const double LineAlpha = 0.35;

        private readonly KnobEngine engine;
        private readonly StepRow steps = new StepRow(UiText.KnobsStepsEnable, UiText.KnobsStepsAdd, UiText.KnobsStepsChoose,
            UiText.KnobsStepsKeys, UiText.KnobsStepsTry);
        private readonly TextBlock title = PageParts.Name(string.Empty, TitleSize);
        private readonly FrameworkElement mark = PlaceMark.InGame();
        private readonly TextBlock text = PageParts.Caption(string.Empty);
        private readonly SHButtonSecondary button = new SHButtonSecondary { VerticalAlignment = VerticalAlignment.Center };
        private Action act;
        private string subject;
        private string told;

        public KnobGuide(KnobEngine engine)
        {
            this.engine = engine;
            button.Click += (sender, arguments) => act?.Invoke();
            var line = new Border { Height = 1, Background = PageParts.ToneBrush(Tone.Idle), Opacity = LineAlpha, Margin = PageParts.BlockMargin };
            var words = PageParts.Stack(PlaceMark.Titled(title, mark), text);
            words.VerticalAlignment = VerticalAlignment.Center;
            var present = AdaptivePanel.WideRow(words, button);
            present.Margin = PageParts.BlockMargin;
            Root = new Plate(PageParts.Stack(steps.Root, line, present));
        }

        public FrameworkElement Root { get; }

        public void Show(KnobSteps now, KnobGame game, bool learning)
        {
            Root.Visibility = Shown(now.Present != KnobStep.Working);
            var next = game.Id + "|" + now.Present + "|" + now.Knob?.Id + "|" + now.Knob?.Setting?.Id + "|" + now.Help;
            if (next != subject) told = null;
            subject = next;
            if (now.Present == KnobStep.Working) return;
            steps.Show(now.Done, (int)now.Present);
            title.Text = TitleOf(now);
            mark.Visibility = Shown(now.Present >= KnobStep.Keys);
            text.Text = told ?? TextOf(now, learning);
            Offer(now, game, learning);
        }

        private void Offer(KnobSteps now, KnobGame game, bool learning)
        {
            string label = null;
            act = null;
            if (now.Present == KnobStep.Enable)
            {
                label = UiText.KnobsTurnOn;
                act = () => engine.Enable(true);
            }
            else if (now.Present == KnobStep.Add && !learning)
            {
                label = UiText.KnobsAdd;
                act = () => engine.Learn(null);
            }
            else if (now.Help == KeysHelp.Give)
            {
                label = UiText.KnobsGiveKeys;
                act = () => text.Text = told = Answer(engine.GiveKeys(game));
            }
            else if (now.Help == KeysHelp.Take)
            {
                label = UiText.KnobsTakeKeys;
                act = () => engine.ForgetKeys(game, now.Knob.Setting);
            }
            button.Visibility = Shown(label != null);
            if (!Equals(button.Content, label)) button.Content = label;
        }

        private static string Answer(KeysGiven given)
        {
            var answer = KnobKeysState.Told(given);
            return given == KeysGiven.Done || given == KeysGiven.GameRuns ? answer : Lines(answer, UiText.KnobsOwnKeysHint);
        }

        private static string TitleOf(KnobSteps now)
        {
            switch (now.Present)
            {
                case KnobStep.Enable: return UiText.KnobsStepsEnable;
                case KnobStep.Add: return now.Knob == null ? UiText.KnobsStepsAdd : UiText.KnobsAgain;
                case KnobStep.Choose: return UiText.KnobsStepsChoose;
                case KnobStep.Keys: return UiText.KnobsStepsKeys;
                default: return UiText.KnobsStepsTry;
            }
        }

        private static string TextOf(KnobSteps now, bool learning)
        {
            switch (now.Present)
            {
                case KnobStep.Enable: return UiText.KnobsGuideEnable;
                case KnobStep.Add: return learning ? UiText.KnobsTeachHint : UiText.KnobsGuideAdd;
                case KnobStep.Choose: return UiText.KnobsGuideChoose;
                case KnobStep.Keys: return KeysText(now.Help);
                default: return TryText(now.Knob);
            }
        }

        private static string TryText(KnobView knob)
        {
            var turn = knob.Setting.Measured ? UiText.KnobsGuideTryMeasured : UiText.KnobsGuideTry;
            return knob.KeysInGame ? turn : UiText.KnobsKeysHint + " " + turn;
        }

        private static string KeysText(KeysHelp help)
        {
            switch (help)
            {
                case KeysHelp.Give: return Lines(UiText.KnobsGuideGive, UiText.KnobsGiveKeysHint);
                case KeysHelp.Take: return UiText.KnobsGuideTake;
                default: return UiText.KnobsGuideSame;
            }
        }

        private static string Lines(string first, string second)
        {
            return first + "\n" + second;
        }

        private static Visibility Shown(bool shown)
        {
            return shown ? Visibility.Visible : Visibility.Collapsed;
        }
    }
}
