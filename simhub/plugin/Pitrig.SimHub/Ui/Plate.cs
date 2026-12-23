using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;

namespace Pitrig.SimHub
{
    internal sealed class Plate : Border
    {
        private const double Corner = 10;
        private const double Line = 1.5;

        private static readonly Brush Paper = Paint.Veil(0x22);

        public Plate(UIElement content)
        {
            Child = content;
            Background = Paper;
            CornerRadius = new CornerRadius(Corner);
            BorderThickness = new Thickness(Line);
            Padding = new Thickness(16, 13, 16, 13);
            Mark(null);
        }

        public void Mark(Brush edge)
        {
            BorderBrush = edge ?? Brushes.Transparent;
        }
    }
}
