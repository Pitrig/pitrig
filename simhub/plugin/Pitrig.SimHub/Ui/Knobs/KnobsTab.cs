using System;
using System.Collections.Generic;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using SimHub.Plugins.Styles;

namespace Pitrig.SimHub
{
    internal sealed class KnobsTab
    {
        private const double Asleep = 0.5;
        private const int KeysEvery = 40;

        private readonly KnobEngine engine;
        private readonly InputState inputs;
        private readonly KnobGuide guide;
        private readonly SHToggleCheckbox enabled = new SHToggleCheckbox();
        private readonly SHToggleCheckbox fromKnobs = new SHToggleCheckbox();
        private readonly TextBlock state = new TextBlock
        {
            FontWeight = FontWeights.SemiBold,
            TextWrapping = TextWrapping.Wrap,
            Margin = new Thickness(0, 2, 0, 0)
        };
        private readonly StateLine shared = new StateLine { Margin = PageParts.BlockMargin };
        private readonly TextBlock note = PageParts.Caption(string.Empty);
        private readonly WrapPanel games = new WrapPanel();
        private readonly WrapPanel row = new WrapPanel { Margin = PageParts.BlockMargin };
        private readonly ContentControl editor = new ContentControl { Focusable = false };
        private readonly Dictionary<KnobGame, Tile> gameTiles = new Dictionary<KnobGame, Tile>();
        private readonly List<KnobCard> cards = new List<KnobCard>();
        private readonly UIElement body;
        private KnobEditor open;
        private Button finish;
        private KnobGame game = KnobGames.All[0];
        private string running;
        private string chosen;
        private string laidOut;
        private string opened;
        private int shows;

        public KnobsTab(KnobEngine engine, InputState inputs, Action openBoard)
        {
            this.engine = engine;
            this.inputs = inputs;
            guide = new KnobGuide(engine);
            enabled.Click += (sender, arguments) => engine.Enable(enabled.IsChecked == true);
            fromKnobs.Click += (sender, arguments) => engine.TakeFromKnobs(fromKnobs.IsChecked == true);
            foreach (var item in KnobGames.All) games.Children.Add(GameTile(item));
            var taking = AdaptivePanel.Row(PageParts.Label(UiText.KnobsFromKnobs, PageParts.Caption(UiText.KnobsFromKnobsHint)), fromKnobs);
            taking.Margin = PageParts.BlockMargin;
            body = PageParts.Stack(games, note, shared, row, editor, taking);
            Content = PageParts.Page(ControlStrip.ForCar(openBoard, state, enabled), guide.Root, body);
        }

        public UIElement Content { get; }

        public void Show()
        {
            var panel = engine.Describe(game);
            if (panel.RunningGame != running)
            {
                running = panel.RunningGame;
                if (KnobGames.Of(running) is KnobGame now && now != game)
                {
                    game = now;
                    panel = engine.Describe(game);
                }
            }
            if (shows % KeysEvery == 0) engine.LoadKeys(game);
            shows = panel.Enabled ? shows + 1 : 0;
            enabled.IsChecked = panel.Enabled;
            fromKnobs.IsChecked = panel.FromKnobs;
            state.Text = !panel.Enabled ? UiText.KnobsOff : panel.Supported ? UiText.KnobsStripWhere : UiText.KnobsOtherGame;
            body.IsEnabled = panel.Enabled;
            body.Opacity = panel.Enabled ? 1 : Asleep;
            note.Text = NoteOf(game);
            note.Visibility = note.Text.Length > 0 ? Visibility.Visible : Visibility.Collapsed;
            shared.Show(Tone.Elsewhere, SharedInputs.Of(inputs.Snapshot(), panel, game));
            foreach (var pair in gameTiles) pair.Value.Mark(pair.Key == game ? PageParts.ToneBrush(Tone.Good) : null);
            Build(panel);
            Update(panel);
        }

        public void Leave()
        {
            engine.FinishLearning(false);
        }

        private Tile GameTile(KnobGame item)
        {
            var tile = new Tile(new TextBlock { Text = item.Title, FontWeight = FontWeights.SemiBold }, () =>
            {
                game = item;
                shows = 0;
                Show();
            }) { Margin = new Thickness(0, 0, 8, 0) };
            gameTiles[item] = tile;
            return tile;
        }

        private void Build(KnobPanelView panel)
        {
            if (panel.Learning != null) chosen = panel.Learning;
            else if (panel.Knobs.All(knob => knob.Id != chosen)) chosen = panel.Knobs.LastOrDefault()?.Id;
            var layout = string.Join("|", panel.Knobs.Select(knob => knob.Id)) + "|" + panel.Learning;
            if (layout != laidOut) LayOut(panel);
            laidOut = layout;
            var subject = game.Id + "|" + chosen + "|" + panel.Learning;
            if (subject != opened) Open(panel);
            opened = subject;
        }

        private void LayOut(KnobPanelView panel)
        {
            cards.Clear();
            row.Children.Clear();
            foreach (var knob in panel.Knobs) Add(() => Choose(knob.Id));
            if (panel.Learning == null) Add(() => engine.Learn(null));
            else if (panel.Knobs.All(knob => knob.Id != panel.Learning)) Add(() => { });
        }

        private void Open(KnobPanelView panel)
        {
            open = panel.Learning == null && chosen != null ? new KnobEditor(engine, game, chosen) : null;
            finish = panel.Learning != null ? KnobEditor.Action(UiText.KnobsDone, () => engine.FinishLearning(true)) : null;
            editor.Content = finish != null ? Lesson(finish) : open?.Content;
        }

        private void Add(Action press)
        {
            var card = new KnobCard(press);
            cards.Add(card);
            row.Children.Add(card.Content);
        }

        private void Choose(string knob)
        {
            chosen = knob;
            Show();
        }

        private void Update(KnobPanelView panel)
        {
            for (var index = 0; index < panel.Knobs.Count; index += 1)
            {
                var knob = panel.Knobs[index];
                if (knob.Id == panel.Learning) Teach(cards[index], KnobLook.Of(knob.Setting).Name, panel);
                else Show(cards[index], knob, panel);
            }
            if (cards.Count > panel.Knobs.Count)
            {
                if (panel.Learning == null) cards.Last().Show(KnobFace.Add, UiText.KnobsAdd, null, UiText.KnobsAddHint, false);
                else Teach(cards.Last(), UiText.KnobsTeach, panel);
            }
            if (finish != null) finish.IsEnabled = panel.Enough;
            var steps = KnobSteps.Of(panel, game, chosen);
            guide.Show(steps, game, panel.Learning != null);
            open?.Show(panel, steps.Help != KeysHelp.None);
        }

        private void Show(KnobCard card, KnobView knob, KnobPanelView panel)
        {
            var status = KnobState.Of(knob, panel);
            card.Show(KnobFace.Of(knob), KnobLook.Of(knob.Setting).Name, status.Tone, status.Text,
                knob.Id == chosen && panel.Learning == null);
        }

        private UIElement Lesson(Button done)
        {
            return KnobEditor.Line(done, KnobEditor.Action(UiText.KnobsCancel, () => engine.FinishLearning(false)));
        }

        private static void Teach(KnobCard card, string title, KnobPanelView panel)
        {
            var hint = panel.Taken ? UiText.KnobsKnown : panel.Relative ? UiText.KnobsRelative : UiText.KnobsTeachHint;
            card.Show(KnobFace.Teach(panel.Found), title, null, hint, true);
        }

        private static string NoteOf(KnobGame game)
        {
            if (game.Native) return UiText.KnobsNative(game.Title);
            return game.Id == TelemetryCatalog.GameAc ? UiText.KnobsNeedsCsp : string.Empty;
        }
    }
}
