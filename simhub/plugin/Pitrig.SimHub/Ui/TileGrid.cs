using System;
using System.Collections.Generic;
using System.Linq;
using System.Windows;
using System.Windows.Controls;

namespace Pitrig.SimHub
{
    internal sealed class TileGrid : Panel
    {
        public const double Gap = 12;

        private readonly double narrowest;
        private readonly List<double> heights = new List<double>();
        private int columns = 1;

        public TileGrid(double narrowest, params UIElement[] tiles)
        {
            this.narrowest = narrowest;
            foreach (var tile in tiles) Children.Add(tile);
        }

        private List<UIElement> Shown => Children.Cast<UIElement>().Where(tile => tile.Visibility != Visibility.Collapsed).ToList();

        protected override Size MeasureOverride(Size available)
        {
            var shown = Shown;
            heights.Clear();
            if (shown.Count == 0) return new Size(0, 0);
            var width = double.IsInfinity(available.Width) ? narrowest * shown.Count : available.Width;
            columns = Math.Max(1, Math.Min(shown.Count, (int)((width + Gap) / (narrowest + Gap))));
            var cell = new Size(CellWidth(width), double.PositiveInfinity);
            for (var index = 0; index < shown.Count; index += 1)
            {
                shown[index].Measure(cell);
                var height = shown[index].DesiredSize.Height;
                if (index % columns == 0) heights.Add(height);
                else heights[heights.Count - 1] = Math.Max(heights[heights.Count - 1], height);
            }
            return new Size(width, heights.Sum() + Gap * (heights.Count - 1));
        }

        protected override Size ArrangeOverride(Size final)
        {
            var shown = Shown;
            var width = CellWidth(final.Width);
            var top = 0.0;
            for (var index = 0; index < shown.Count; index += 1)
            {
                var column = index % columns;
                var height = heights[index / columns];
                shown[index].Arrange(new Rect(column * (width + Gap), top, width, height));
                if (column == columns - 1) top += height + Gap;
            }
            return final;
        }

        private double CellWidth(double width)
        {
            return Math.Max(0, (width - Gap * (columns - 1)) / columns);
        }
    }
}
