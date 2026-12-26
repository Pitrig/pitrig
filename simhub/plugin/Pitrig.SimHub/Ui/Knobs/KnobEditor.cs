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
        private const double TileWidth = 150;
        private const double CodeSize = 16;
        private const string Swap = " ⇄";
        private const string SwapMark = "⇄ ";

        private readonly KnobEngine engine;
        private readonly KnobGame game;
        private readonly string knob;
        private readonly Dictionary<string, Tile> tiles = new Dictionary<string, Tile>();
        private readonly Dictionary<string, TextBlock> owners = new Dictionary<string, TextBlock>();
        private readonly TextBlock swapHint = PageParts.Caption(SwapMark + UiText.KnobsTaken);
        private readonly KeysPart keys;
        private readonly ScaleRuler scale;
        private readonly TextBlock scaleHint = PageParts.Caption(UiText.KnobsScaleHint);
        private readonly StackPanel details;
        private KnobView view;

        public KnobEditor(KnobEngine engine, KnobGame game, string knob)
        {
            this.engine = engine;
            this.game = game;
            this.knob = knob;
            var choices = new WrapPanel { Margin = PageParts.RowMargin };
            foreach (var setting in game.Settings) choices.Children.Add(Choice(setting));
            keys = new KeysPart(engine, game);
            scale = new ScaleRuler(way => engine.Shift(game, view.Setting, way));
            details = PageParts.Stack(
                Heading(UiText.KnobsKeys, PlaceMark.InGame()), keys.Root,
                Heading(UiText.KnobsScale, PlaceMark.Here()), scale.Root, scaleHint);
            Content = AdaptivePanel.Columns(
                PageParts.Stack(Heading(UiText.KnobsChanges, PlaceMark.Here()), choices, swapHint, Actions()),
                details);
        }

        public UIElement Content { get; }

        public void Show(KnobPanelView panel, bool guided)
        {
            view = panel.Knobs.First(item => item.Id == knob);
            var swaps = false;
            foreach (var setting in game.Settings)
            {
                var chosen = view.Setting?.Id == setting.Id;
                var taken = !chosen && panel.Knobs.Any(item => item.Setting?.Id == setting.Id);
                var look = KnobLook.Of(setting);
                swaps |= taken;
                tiles[setting.Id].Mark(chosen ? look.Accent : null);
                tiles[setting.Id].ToolTip = taken ? UiText.KnobsTaken : null;
                owners[setting.Id].Text = taken ? look.Name + Swap : look.Name;
            }
            swapHint.Visibility = Shown(swaps);
            details.Visibility = Shown(view.Setting != null);
            if (view.Setting == null) return;
            keys.Show(view, panel, guided);
            scale.Root.Visibility = Shown(view.First != null);
            scaleHint.Visibility = Shown(view.Setting.Measured);
            scale.Show(view);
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

        private StackPanel Actions()
        {
            return Line(
                Action(UiText.KnobsReverse, () => engine.Reverse(knob)),
                Action(UiText.KnobsAgain, () => engine.Learn(knob)),
                Action(UiText.KnobsRemove, () => engine.Remove(knob)));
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

        private static FrameworkElement Heading(string text, FrameworkElement mark)
        {
            var heading = PlaceMark.Titled(new TextBlock { Text = text, FontWeight = FontWeights.SemiBold }, mark);
            heading.Margin = PageParts.BlockMargin;
            return heading;
        }
    }
}
