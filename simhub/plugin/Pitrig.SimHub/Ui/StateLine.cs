using System.Windows;
using System.Windows.Controls;
using System.Windows.Shapes;

namespace Pitrig.SimHub
{
    internal sealed class StateLine : Grid
    {
        private const double DotGap = 8;

        private readonly Ellipse dot = PageParts.Dot();
        private readonly TextBlock text = PageParts.Caption(string.Empty);

        public StateLine()
        {
            ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
            ColumnDefinitions.Add(new ColumnDefinition());
            dot.Margin = new Thickness(0, 6, DotGap, 0);
            SetColumn(text, 1);
            Children.Add(dot);
            Children.Add(text);
        }

        public void Show(Tone tone, string words)
        {
            dot.Fill = PageParts.ToneBrush(tone);
            text.Text = words ?? string.Empty;
            Visibility = string.IsNullOrEmpty(words) ? Visibility.Collapsed : Visibility.Visible;
        }
    }
}
