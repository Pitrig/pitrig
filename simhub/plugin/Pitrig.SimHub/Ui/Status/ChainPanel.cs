using System;
using System.Collections.Generic;
using System.Linq;
using System.Windows;
using System.Windows.Controls;

namespace Pitrig.SimHub
{
    internal sealed class ChainPanel : Panel
    {
        private const double GameWidth = 226;
        private const double LineWidth = 172;
        private const double HubWidth = 116;
        private const double BranchWidth = 196;
        private const double Pictures = GameWidth + LineWidth + HubWidth + BranchWidth + BoardBlock.PictureWidth + BoardBlock.Gap;
        private const double TextWidth = 190;
        private const double WideFrom = 884;
        private const double StackedScale = 0.85;
        private const double BoardGap = 10;
        private const double RateGap = 14;
        private const double WireGap = 10;
        private const double LinkGap = 5;
        private const double Crowd = 3;
        private const double CrowdScale = 0.75;

        private readonly Wires wires = new Wires();
        private readonly GameBlock game = new GameBlock();
        private readonly TextBlock rate = PageParts.Name(string.Empty, 16);
        private readonly TextBlock rateHint = PageParts.Caption(string.Empty);
        private readonly StackPanel flow;
        private readonly HubBlock hub = new HubBlock();
        private readonly List<BoardBlock> boards = new List<BoardBlock>();
        private StatusView view;
        private bool wide;
        private double scale;

        public ChainPanel()
        {
            rate.TextAlignment = TextAlignment.Center;
            rateHint.TextAlignment = TextAlignment.Center;
            flow = PageParts.Stack(rate, rateHint);
            foreach (var child in new UIElement[] { wires, game, flow, hub }) Children.Add(child);
        }

        public void Show(StatusView next)
        {
            var rewired = view == null || !next.Boards.Select(Signal).SequenceEqual(view.Boards.Select(Signal)) ||
                          next.Playing != view.Playing || next.Passing != view.Passing || next.Configurator.Tone != view.Configurator.Tone;
            view = next;
            game.Show(view);
            hub.Show(view.Configurator);
            rate.Text = view.Rate ?? string.Empty;
            rate.Visibility = view.Rate == null ? Visibility.Collapsed : Visibility.Visible;
            rateHint.Text = view.Rate == null ? UiText.StatusNoData : UiText.StatusPerSecond;
            if (!view.Boards.Select(board => board.Port).SequenceEqual(boards.Select(block => block.Port))) Rebuild();
            else for (var index = 0; index < boards.Count; index += 1) boards[index].Show(view.Boards[index]);
            if (rewired) InvalidateArrange();
            wires.Refresh();
        }

        protected override Size MeasureOverride(Size available)
        {
            wide = available.Width >= WideFrom;
            scale = wide ? Math.Min(1, (available.Width - TextWidth) / Pictures) : StackedScale;
            wires.Measure(available);
            game.Resize(scale);
            game.Measure(new Size(GameWidth * scale, double.PositiveInfinity));
            hub.Resize(scale);
            hub.Measure(new Size((HubWidth + LineWidth) * scale, double.PositiveInfinity));
            flow.Measure(new Size((LineWidth - 2 * WireGap) * scale, double.PositiveInfinity));
            var room = new Size(Math.Max(0, available.Width - (wide ? BoardsLeft : 0)), double.PositiveInfinity);
            foreach (var board in boards)
            {
                board.Resize(boards.Count < Crowd ? scale : scale * CrowdScale);
                board.Measure(room);
            }
            return new Size(available.Width, wide ? Math.Max(BoardsHeight, Above + Below) : Above + Below + BoardGap + BoardsHeight);
        }

        protected override Size ArrangeOverride(Size final)
        {
            if (view == null) return final;
            var axis = wide ? Above + Math.Max(0, final.Height - Above - Below) / 2 : Above;
            var gameWidth = GameWidth * scale;
            game.Arrange(new Rect(0, axis - game.Axis, gameWidth, game.DesiredSize.Height));
            var lineLeft = gameWidth;
            flow.Arrange(new Rect(lineLeft + WireGap * scale, axis - RateGap - flow.DesiredSize.Height,
                (LineWidth - 2 * WireGap) * scale, flow.DesiredSize.Height));
            var middle = HubLeft + HubWidth * scale / 2;
            hub.Arrange(new Rect(middle - hub.DesiredSize.Width / 2, axis - hub.Axis, hub.DesiredSize.Width, hub.DesiredSize.Height));
            var lines = new List<Wire>
            {
                new Wire
                {
                    From = new Point(GameRight + WireGap, axis),
                    To = new Point(HubLeft - WireGap, axis),
                    Tone = view.Playing ? Tone.Good : Tone.Idle,
                    Moving = view.Playing
                },
                new Wire
                {
                    From = new Point(middle, axis - hub.Axis + hub.TileTop - HubBlock.LinkHeight + LinkGap),
                    To = new Point(middle, axis - hub.Axis + hub.TileTop - LinkGap),
                    Tone = view.Configurator.Tone,
                    Moving = view.Passing,
                    Loose = true
                }
            };
            var top = wide ? axis - Math.Min(axis, BoardsHeight / 2) : Above + Below + BoardGap;
            if (wide) top = Math.Max(0, Math.Min(top, final.Height - BoardsHeight));
            for (var index = 0; index < boards.Count; index += 1)
            {
                var height = boards[index].DesiredSize.Height;
                boards[index].Arrange(new Rect(wide ? BoardsLeft : 0, top, Math.Max(0, final.Width - (wide ? BoardsLeft : 0)), height));
                if (wide) lines.Add(Branch(view.Boards[index], boards[index], axis, top + height / 2));
                top += height + BoardGap;
            }
            wires.Show(lines);
            wires.Arrange(new Rect(final));
            return final;
        }

        private double GameRight => (GameWidth * scale - game.DesiredSize.Width) / 2 + game.PictureRight;

        private double HubLeft => (GameWidth + LineWidth) * scale;

        private double BoardsLeft => (GameWidth + LineWidth + HubWidth + BranchWidth) * scale;

        private double BoardsHeight => boards.Sum(board => board.DesiredSize.Height) + BoardGap * Math.Max(0, boards.Count - 1);

        private double Above
        {
            get
            {
                var above = Math.Max(Math.Max(game.Axis, hub.Axis), flow.DesiredSize.Height + RateGap);
                return wide && boards.Count == 1 ? Math.Max(above, boards[0].DesiredSize.Height / 2) : above;
            }
        }

        private double Below => Math.Max(game.DesiredSize.Height - game.Axis, hub.DesiredSize.Height - hub.Axis);

        private Wire Branch(BoardView board, BoardBlock block, double axis, double y)
        {
            var middle = HubLeft + HubWidth * scale / 2;
            var from = board.Held
                ? new Point(middle + hub.TileShare / 2 + WireGap, axis - hub.Axis + hub.TileMiddle)
                : new Point(middle + hub.EmblemWidth / 2 + WireGap, axis);
            return new Wire
            {
                From = from,
                To = new Point(BoardsLeft + block.Plug - WireGap, y),
                Tone = board.Tone,
                Moving = board.Moving,
                Broken = board.Broken,
                Loose = board.Loose
            };
        }

        private void Rebuild()
        {
            foreach (var board in boards) Children.Remove(board);
            boards.Clear();
            foreach (var board in view.Boards)
            {
                var block = new BoardBlock(board);
                boards.Add(block);
                Children.Add(block);
            }
            InvalidateMeasure();
        }

        private static Tuple<Tone, bool, bool, bool, bool> Signal(BoardView board)
        {
            return Tuple.Create(board.Tone, board.Moving, board.Broken, board.Held, board.Loose);
        }
    }
}
