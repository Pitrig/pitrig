using System;
using System.Windows;
using System.Windows.Controls;

namespace Pitrig.SimHub
{
    internal sealed class ControlStrip : Panel
    {
        private const double Gap = TileGrid.Gap;
        private const double FoldBelow = 800;
        private const double PresentShare = 0.58;

        private readonly UIElement board;
        private readonly UIElement car;
        private readonly double boardShare;
        private bool beside;

        private ControlStrip(ControlHalf board, ControlHalf car, double boardShare)
        {
            this.board = board.Root;
            this.car = car.Root;
            this.boardShare = boardShare;
            Children.Add(this.board);
            Children.Add(this.car);
        }

        public static ControlStrip ForBoard(Action openCar)
        {
            var where = PageParts.Caption(UiText.ButtonsStripWhere);
            where.VerticalAlignment = VerticalAlignment.Center;
            var open = PageParts.ConfiguratorButton();
            open.Margin = new Thickness(0, 0, Gap, 0);
            var foot = new WrapPanel { Margin = PageParts.RowMargin };
            foot.Children.Add(open);
            foot.Children.Add(where);
            return new ControlStrip(
                ControlHalf.Present(SceneArt.Board(), UiText.ButtonsStripTitle, UiText.ButtonsStripWhat + " " + UiText.ButtonsStripCar, foot),
                ControlHalf.Other(SceneArt.Car(), UiText.KnobsStripTitle, UiText.KnobsStripWhat, UiText.TabsKnobs, openCar),
                PresentShare);
        }

        public static ControlStrip ForCar(Action openBoard, UIElement state, UIElement enabled)
        {
            return new ControlStrip(
                ControlHalf.Other(SceneArt.Board(), UiText.ButtonsStripTitle, UiText.ButtonsStripWhat, UiText.TabsButtons, openBoard),
                ControlHalf.Present(SceneArt.Car(), UiText.KnobsStripTitle, UiText.KnobsStripWhat + " " + UiText.KnobsStripExample, state, enabled),
                1 - PresentShare);
        }

        protected override Size MeasureOverride(Size available)
        {
            beside = available.Width >= FoldBelow;
            var first = BoardWidth(available.Width);
            board.Measure(new Size(first, double.PositiveInfinity));
            car.Measure(new Size(beside ? available.Width - Gap - first : available.Width, double.PositiveInfinity));
            return new Size(available.Width, beside
                ? Math.Max(board.DesiredSize.Height, car.DesiredSize.Height)
                : board.DesiredSize.Height + Gap + car.DesiredSize.Height);
        }

        protected override Size ArrangeOverride(Size final)
        {
            var first = BoardWidth(final.Width);
            if (beside)
            {
                board.Arrange(new Rect(0, 0, first, final.Height));
                car.Arrange(new Rect(first + Gap, 0, Math.Max(0, final.Width - first - Gap), final.Height));
                return final;
            }
            board.Arrange(new Rect(0, 0, first, board.DesiredSize.Height));
            car.Arrange(new Rect(0, board.DesiredSize.Height + Gap, final.Width, car.DesiredSize.Height));
            return final;
        }

        private double BoardWidth(double width)
        {
            return beside ? Math.Max(0, (width - Gap) * boardShare) : width;
        }
    }
}
