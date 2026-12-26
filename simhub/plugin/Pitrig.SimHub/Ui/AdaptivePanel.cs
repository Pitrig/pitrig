using System;
using System.Windows;
using System.Windows.Controls;

namespace Pitrig.SimHub
{
    internal sealed class AdaptivePanel : Panel
    {
        private const double Gap = 24;
        private const double StackGap = 6;
        private const double ColumnLimit = 640;
        private const double ColumnsFrom = 880;
        private const double LeadMinimum = 190;

        private readonly bool columns;
        private readonly double limit;
        private readonly double narrowest;
        private bool beside;

        private AdaptivePanel(bool columns, UIElement first, UIElement second, double limit = ColumnLimit, double narrowest = LeadMinimum)
        {
            this.columns = columns;
            this.limit = limit;
            this.narrowest = narrowest;
            Children.Add(first);
            Children.Add(second);
        }

        private UIElement First => Children[0];

        private UIElement Second => Children[1];

        public static AdaptivePanel Columns(UIElement first, UIElement second)
        {
            return new AdaptivePanel(true, first, second);
        }

        public static AdaptivePanel Row(UIElement label, UIElement control)
        {
            return new AdaptivePanel(false, label, control) { Margin = PageParts.RowMargin };
        }

        public static AdaptivePanel WideRow(UIElement label, UIElement control, double narrowest = LeadMinimum)
        {
            return new AdaptivePanel(false, label, control, double.PositiveInfinity, narrowest) { VerticalAlignment = VerticalAlignment.Center };
        }

        protected override Size MeasureOverride(Size available)
        {
            return columns ? MeasureColumns(available.Width) : MeasureRow(available.Width);
        }

        protected override Size ArrangeOverride(Size final)
        {
            if (columns) ArrangeColumns(final);
            else ArrangeRow(final);
            return final;
        }

        private static double ColumnWidth(double width, bool split)
        {
            return Math.Min(ColumnLimit, split ? (width - Gap) / 2 : width);
        }

        private Size MeasureColumns(double available)
        {
            var width = Math.Min(available, ColumnLimit * 2 + Gap);
            beside = width >= ColumnsFrom;
            var column = new Size(ColumnWidth(width, beside), double.PositiveInfinity);
            First.Measure(column);
            Second.Measure(column);
            var height = beside
                ? Math.Max(First.DesiredSize.Height, Second.DesiredSize.Height)
                : First.DesiredSize.Height + Second.DesiredSize.Height;
            return new Size(beside ? column.Width * 2 + Gap : column.Width, height);
        }

        private void ArrangeColumns(Size final)
        {
            var width = ColumnWidth(final.Width, beside);
            if (beside)
            {
                First.Arrange(new Rect(0, 0, width, final.Height));
                Second.Arrange(new Rect(width + Gap, 0, width, final.Height));
                return;
            }
            First.Arrange(new Rect(0, 0, width, First.DesiredSize.Height));
            Second.Arrange(new Rect(0, First.DesiredSize.Height, width, Second.DesiredSize.Height));
        }

        private Size MeasureRow(double available)
        {
            var width = Math.Min(available, limit);
            Second.Measure(new Size(width, double.PositiveInfinity));
            var lead = width - Gap - Second.DesiredSize.Width;
            beside = lead >= narrowest;
            First.Measure(new Size(beside ? lead : width, double.PositiveInfinity));
            return new Size(width, beside
                ? Math.Max(First.DesiredSize.Height, Second.DesiredSize.Height)
                : First.DesiredSize.Height + StackGap + Second.DesiredSize.Height);
        }

        private void ArrangeRow(Size final)
        {
            var size = Second.DesiredSize;
            if (beside)
            {
                First.Arrange(new Rect(0, 0, Math.Max(0, final.Width - Gap - size.Width), final.Height));
                Second.Arrange(new Rect(Math.Max(0, final.Width - size.Width), (final.Height - size.Height) / 2, size.Width, size.Height));
                return;
            }
            First.Arrange(new Rect(0, 0, final.Width, First.DesiredSize.Height));
            Second.Arrange(new Rect(0, First.DesiredSize.Height + StackGap, Math.Min(final.Width, size.Width), size.Height));
        }
    }
}
