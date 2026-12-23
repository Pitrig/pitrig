using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;

namespace Pitrig.SimHub
{
    internal sealed class SourceChip
    {
        private const double DigitSize = 13;
        private const double BadgeSize = 22;

        private static readonly Brush PitrigColor = Paint.Solid(0xFFC27BFF);
        private static readonly Brush LovelyColor = Paint.Solid(0xFF8FB7D8);
        private static readonly Brush DigitInk = Paint.Solid(0xFF14101C);

        private readonly Border badge;
        private readonly TextBlock name = new TextBlock { FontWeight = FontWeights.SemiBold, VerticalAlignment = VerticalAlignment.Center };

        public SourceChip(string number)
        {
            badge = new Border
            {
                Width = BadgeSize,
                Height = BadgeSize,
                CornerRadius = new CornerRadius(BadgeSize / 2),
                Child = new TextBlock
                {
                    Text = number,
                    FontSize = DigitSize,
                    FontWeight = FontWeights.SemiBold,
                    Foreground = DigitInk,
                    HorizontalAlignment = HorizontalAlignment.Center,
                    VerticalAlignment = VerticalAlignment.Center
                }
            };
            Root = new Border
            {
                BorderThickness = new Thickness(1.5),
                CornerRadius = new CornerRadius(8),
                Padding = new Thickness(7, 5, 12, 5),
                VerticalAlignment = VerticalAlignment.Center,
                Child = NumberRow.Line(badge, name)
            };
        }

        public Border Root { get; }

        public void Show(bool lovely)
        {
            var color = lovely ? LovelyColor : PitrigColor;
            badge.Background = color;
            Root.BorderBrush = color;
            name.Text = lovely ? UiText.SettingsLovelyPrimaryLovely : UiText.SettingsLovelyPrimaryPitrig;
        }
    }
}
