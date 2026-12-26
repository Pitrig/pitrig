using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;

namespace Pitrig.SimHub
{
    internal static class PlaceMark
    {
        private const double TextSize = 12;
        private const double Line = 1.2;

        public static FrameworkElement Here()
        {
            return Of(UiText.KnobsHere, Paint.Blue);
        }

        public static FrameworkElement InGame()
        {
            return Of(UiText.KnobsInGame, PageParts.ToneBrush(Tone.Waiting));
        }

        public static FrameworkElement Titled(TextBlock title, FrameworkElement mark)
        {
            mark.Margin = new Thickness(9, 0, 0, 0);
            var line = new WrapPanel();
            title.VerticalAlignment = VerticalAlignment.Center;
            line.Children.Add(title);
            line.Children.Add(mark);
            return line;
        }

        private static Border Of(string text, Brush edge)
        {
            return new Border
            {
                BorderBrush = edge,
                BorderThickness = new Thickness(Line),
                CornerRadius = new CornerRadius(TextSize),
                Padding = new Thickness(8, 0, 8, 1),
                VerticalAlignment = VerticalAlignment.Center,
                Child = new TextBlock { Text = text, FontSize = TextSize, FontWeight = FontWeights.SemiBold }
            };
        }
    }
}
