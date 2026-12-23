using System;
using System.Windows;
using System.Windows.Controls;

namespace Pitrig.SimHub
{
    internal sealed class KeysPart
    {
        private const double Gap = 12;

        private readonly KnobEngine engine;
        private readonly KnobGame game;
        private readonly KeyCap less;
        private readonly KeyCap more;
        private readonly StateLine state = new StateLine();
        private readonly StackPanel take;
        private readonly StackPanel offer;
        private readonly TextBlock offerHint = PageParts.Caption(UiText.KnobsGiveKeysHint);
        private KnobView view;
        private string offered;

        public KeysPart(KnobEngine engine, KnobGame game)
        {
            this.engine = engine;
            this.game = game;
            less = new KeyCap(UiText.KnobsLess, key => Use(Other(key, view.Keys?.Up, view.Keys?.Down), key));
            more = new KeyCap(UiText.KnobsMore, key => Use(key, Other(key, view.Keys?.Down, view.Keys?.Up)));
            take = KnobEditor.Line(KnobEditor.Action(UiText.KnobsTakeKeys, () => engine.ForgetKeys(game, view.Setting)));
            offer = PageParts.Stack(
                KnobEditor.Line(KnobEditor.Action(UiText.KnobsGiveKeys, () => offerHint.Text = KnobKeysState.Told(engine.GiveKeys(game)))),
                offerHint, PageParts.Caption(UiText.KnobsOwnKeysHint));
            var words = PageParts.Stack(state, PageParts.Caption(UiText.KnobsKeysWhy));
            words.VerticalAlignment = VerticalAlignment.Center;
            Root = PageParts.Stack(PageParts.Beside(KnobEditor.Line(less.Content, more.Content), Gap, words), take, offer);
        }

        public FrameworkElement Root { get; }

        public void Show(KnobView next, KnobPanelView panel, bool guided)
        {
            view = next;
            less.Show(view.Keys?.Down ?? 0);
            more.Show(view.Keys?.Up ?? 0);
            Tell(KnobKeysState.Of(view, panel), panel);
            var help = guided ? KeysHelp.None : KnobKeysState.HelpFor(view, game);
            take.Visibility = help == KeysHelp.Take ? Visibility.Visible : Visibility.Collapsed;
            offer.Visibility = help == KeysHelp.Give ? Visibility.Visible : Visibility.Collapsed;
            var subject = help == KeysHelp.Give ? view.Setting.Id : null;
            if (subject != offered) offerHint.Text = UiText.KnobsGiveKeysHint;
            offered = subject;
        }

        private void Tell(KeysState known, KnobPanelView panel)
        {
            switch (known)
            {
                case KeysState.Known:
                    state.Show(Tone.Good, UiText.KnobsKeysKnown);
                    break;
                case KeysState.Missing:
                    state.Show(Tone.Waiting, UiText.KnobsKeysMissing);
                    break;
                case KeysState.Unsure:
                    state.Show(Tone.Idle, UiText.KnobsKeysHint);
                    break;
                default:
                    state.Show(Tone.Idle, panel.Enabled ? Unread() : null);
                    break;
            }
        }

        private string Unread()
        {
            if (view.HasKeys) return UiText.KnobsKeysHint;
            return game.Bindings == null ? UiText.KnobsKeysUnread : null;
        }

        private void Use(int up, int down)
        {
            engine.UseKeys(game, view.Setting, up, down);
        }

        private static int Other(int chosen, int? present, int? replaced)
        {
            return (present == chosen ? replaced : present) ?? 0;
        }
    }
}
