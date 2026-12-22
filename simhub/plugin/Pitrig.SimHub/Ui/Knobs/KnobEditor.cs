using System;
using System.Collections.Generic;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using SimHub.Plugins.Styles;

namespace Pitrig.SimHub
{
    internal sealed class KnobEditor
    {
        private const string Lower = "‹";
        private const string Higher = "›";
        private const double TileWidth = 150;
        private const double ScaleWidth = 110;
        private const double CodeSize = 16;
        private const string Swap = " ⇄";

        private readonly KnobEngine engine;
        private readonly KnobGame game;
        private readonly string knob;
        private readonly Dictionary<string, Tile> tiles = new Dictionary<string, Tile>();
        private readonly Dictionary<string, TextBlock> owners = new Dictionary<string, TextBlock>();
        private readonly KeyCap less;
        private readonly KeyCap more;
        private readonly TextBlock keysHint = PageParts.Caption(string.Empty);
        private readonly StackPanel take;
        private readonly StackPanel offer;
        private readonly TextBlock offerHint = PageParts.Caption(UiText.KnobsGiveKeysHint);
        private readonly TextBlock scale = new TextBlock
        {
            FontSize = CodeSize,
            FontWeight = FontWeights.SemiBold,
            Width = ScaleWidth,
            TextAlignment = TextAlignment.Center,
            VerticalAlignment = VerticalAlignment.Center
        };
        private readonly TextBlock scaleHint = PageParts.Caption(UiText.KnobsScaleHint);
        private readonly StackPanel shifter;
        private readonly StackPanel details;
        private KnobView view;
        private string offered;

        public KnobEditor(KnobEngine engine, KnobGame game, string knob)
        {
            this.engine = engine;
            this.game = game;
            this.knob = knob;
            var choices = new WrapPanel { Margin = PageParts.RowMargin };
            foreach (var setting in game.Settings) choices.Children.Add(Choice(setting));
            less = new KeyCap(UiText.KnobsLess, key => UseKeys(Other(key, view.Keys?.Up, view.Keys?.Down), key));
            more = new KeyCap(UiText.KnobsMore, key => UseKeys(key, Other(key, view.Keys?.Down, view.Keys?.Up)));
            take = Line(Action(UiText.KnobsTakeKeys, () => engine.ForgetKeys(game, view.Setting)));
            offer = PageParts.Stack(Line(Action(UiText.KnobsGiveKeys, () => offerHint.Text = Told(engine.GiveKeys(game)))), offerHint);
            shifter = Line(Arrow(Lower, -1), scale, Arrow(Higher, 1));
            details = PageParts.Stack(
                Heading(UiText.KnobsKeys), offer, Line(less.Content, more.Content), keysHint, take,
                Heading(UiText.KnobsScale), shifter, scaleHint);
            Content = AdaptivePanel.Columns(
                PageParts.Stack(Heading(UiText.KnobsChanges), choices, Actions()),
                details);
        }

        public UIElement Content { get; }

        public void Show(KnobPanelView panel)
        {
            view = panel.Knobs.First(item => item.Id == knob);
            foreach (var setting in game.Settings)
            {
                var chosen = view.Setting?.Id == setting.Id;
                var taken = !chosen && panel.Knobs.Any(item => item.Setting?.Id == setting.Id);
                var look = KnobLook.Of(setting);
                tiles[setting.Id].Mark(chosen ? look.Accent : null);
                tiles[setting.Id].ToolTip = taken ? UiText.KnobsTaken : null;
                owners[setting.Id].Text = taken ? look.Name + Swap : look.Name;
            }
            details.Visibility = Shown(view.Setting != null);
            if (view.Setting == null) return;
            less.Show(view.Keys?.Down ?? 0);
            more.Show(view.Keys?.Up ?? 0);
            var lacking = game.Bindings != null && game.Bindings.Knows(view.Setting.Id) &&
                          !KnobKeys.Complete(view.GameKeys ?? view.Keys);
            keysHint.Text = view.KeysInGame ? UiText.KnobsKeysFromGame : lacking ? UiText.KnobsOwnKeysHint : UiText.KnobsKeysHint;
            take.Visibility = Shown(view.KeysUnknown && KnobKeys.Complete(view.GameKeys));
            Offer(lacking);
            shifter.Visibility = Shown(view.First != null);
            scaleHint.Visibility = Shown(view.Setting.Measured);
            scale.Text = KnobLook.Text(view.Setting, view.ValueAt(1)) + " – " +
                         KnobLook.Text(view.Setting, view.ValueAt(view.Positions));
        }

        private void Offer(bool offering)
        {
            var next = offering ? view.Setting.Id : null;
            if (next != offered) offerHint.Text = UiText.KnobsGiveKeysHint;
            offered = next;
            offer.Visibility = Shown(offering);
        }

        private Tile Choice(CarSetting setting)
        {
            var look = KnobLook.Of(setting);
            var code = new TextBlock { Text = look.Code, FontSize = CodeSize, FontWeight = FontWeights.Bold, Foreground = look.Accent };
            var owner = PageParts.Caption(look.Name);
            var tile = new Tile(PageParts.Stack(code, owner), () =>
                engine.Assign(game, knob, view.Setting?.Id == setting.Id ? string.Empty : setting.Id))
            {
                Width = TileWidth,
                Margin = new Thickness(0, 0, 8, 8),
                VerticalContentAlignment = VerticalAlignment.Top
            };
            tiles[setting.Id] = tile;
            owners[setting.Id] = owner;
            return tile;
        }

        private Tile Arrow(string sign, int way)
        {
            var text = new TextBlock { Text = sign, FontSize = CodeSize + 4, FontWeight = FontWeights.SemiBold };
            return new Tile(text, () => engine.Shift(game, view.Setting, way)) { Padding = new Thickness(14, 2, 14, 6) };
        }

        private StackPanel Actions()
        {
            return Line(
                Action(UiText.KnobsReverse, () => engine.Reverse(knob)),
                Action(UiText.KnobsAgain, () => engine.Learn(knob)),
                Action(UiText.KnobsRemove, () => engine.Remove(knob)));
        }

        private void UseKeys(int up, int down)
        {
            engine.UseKeys(game, view.Setting, up, down);
        }

        private static int Other(int chosen, int? present, int? replaced)
        {
            return (present == chosen ? replaced : present) ?? 0;
        }

        private static Visibility Shown(bool shown)
        {
            return shown ? Visibility.Visible : Visibility.Collapsed;
        }

        public static Button Action(string text, Action act)
        {
            var button = new SHButtonSecondary { Content = text, Margin = new Thickness(0, 0, 8, 0) };
            button.Click += (sender, arguments) => act();
            return button;
        }

        public static StackPanel Line(params UIElement[] parts)
        {
            var line = PageParts.Stack(parts);
            line.Orientation = Orientation.Horizontal;
            line.Margin = PageParts.RowMargin;
            return line;
        }

        private static string Told(KeysGiven given)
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

        private static TextBlock Heading(string text)
        {
            return new TextBlock { Text = text, FontWeight = FontWeights.SemiBold, Margin = PageParts.BlockMargin };
        }
    }
}
