using System;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Shapes;

namespace Pitrig.SimHub
{
    internal sealed class KnobCard
    {
        private const double DialSize = 184;
        private const double CardWidth = 212;
        private const double NameSize = 15;

        private readonly KnobDial dial = new KnobDial(DialSize);
        private readonly TextBlock name = new TextBlock
        {
            FontSize = NameSize,
            FontWeight = FontWeights.SemiBold,
            TextAlignment = TextAlignment.Center,
            TextWrapping = TextWrapping.Wrap,
            Margin = new Thickness(0, 4, 0, 2)
        };
        private readonly TextBlock state = new TextBlock { TextWrapping = TextWrapping.Wrap, Opacity = 0.75 };
        private readonly Ellipse dot = PageParts.Dot();
        private readonly Tile tile;

        public KnobCard(Action press)
        {
            dot.Margin = new Thickness(0, 4, 7, 0);
            var line = new StackPanel { Orientation = Orientation.Horizontal, HorizontalAlignment = HorizontalAlignment.Center };
            line.Children.Add(dot);
            state.MaxWidth = DialSize - 20;
            line.Children.Add(state);
            tile = new Tile(PageParts.Stack(dial, name, line), press, true)
            {
                Width = CardWidth,
                Margin = new Thickness(0, 0, 8, 8),
                Padding = new Thickness(6, 8, 6, 12),
                HorizontalContentAlignment = HorizontalAlignment.Center,
                VerticalContentAlignment = VerticalAlignment.Top
            };
        }

        public UIElement Content => tile;

        public void Show(KnobFace face, string title, Tone? tone, string text, bool chosen)
        {
            dial.Show(face);
            name.Text = title;
            state.Text = text;
            dot.Visibility = tone.HasValue ? Visibility.Visible : Visibility.Collapsed;
            if (tone.HasValue) dot.Fill = PageParts.ToneBrush(tone.Value);
            tile.Mark(chosen ? face.Accent : null);
        }
    }
}
