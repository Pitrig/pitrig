using System;
using System.Windows;
using System.Windows.Controls;

namespace Pitrig.SimHub
{
    internal sealed class SplitPanel : Panel
    {
        private const double Gap = TileGrid.Gap;

        private readonly UIElement main;
        private readonly UIElement side;
        private readonly double narrowest;
        private readonly double sideWidth;
        private bool beside;

        public SplitPanel(UIElement main, double narrowest, UIElement side, double sideWidth)
        {
            this.main = main;
            this.narrowest = narrowest;
            this.side = side;
            this.sideWidth = sideWidth;
            Children.Add(main);
            Children.Add(side);
        }

        private bool Alone => side.Visibility == Visibility.Collapsed;

        protected override Size MeasureOverride(Size available)
        {
            beside = !Alone && available.Width >= narrowest + Gap + sideWidth;
            side.Measure(new Size(beside ? sideWidth : available.Width, double.PositiveInfinity));
            main.Measure(new Size(beside ? available.Width - Gap - sideWidth : available.Width, double.PositiveInfinity));
            return new Size(available.Width, beside
                ? Math.Max(main.DesiredSize.Height, side.DesiredSize.Height)
                : main.DesiredSize.Height + (Alone ? 0 : Gap + side.DesiredSize.Height));
        }

        protected override Size ArrangeOverride(Size final)
        {
            if (beside)
            {
                main.Arrange(new Rect(0, 0, Math.Max(0, final.Width - Gap - sideWidth), final.Height));
                side.Arrange(new Rect(Math.Max(0, final.Width - sideWidth), 0, sideWidth, final.Height));
                return final;
            }
            main.Arrange(new Rect(0, 0, final.Width, main.DesiredSize.Height));
            side.Arrange(new Rect(0, main.DesiredSize.Height + Gap, final.Width, side.DesiredSize.Height));
            return final;
        }
    }
}
