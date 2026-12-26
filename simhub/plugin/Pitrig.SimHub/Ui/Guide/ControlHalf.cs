using System;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using SimHub.Plugins.Styles;

namespace Pitrig.SimHub
{
    internal sealed class ControlHalf
    {
        private const double PresentSize = 17;
        private const double OtherSize = 15;
        private const double Dimmed = 0.6;
        private const string Arrow = "→ ";

        private static readonly Brush Hairline = Paint.Veil(0x55);

        private ControlHalf(FrameworkElement root)
        {
            Root = root;
        }

        public FrameworkElement Root { get; }

        public static ControlHalf Present(Sketch<bool> scene, string title, string what, UIElement foot, UIElement control = null)
        {
            var words = PageParts.Stack(PageParts.Name(title, PresentSize), PageParts.Caption(what), foot);
            words.VerticalAlignment = VerticalAlignment.Center;
            var plate = Framed(scene, control == null ? (UIElement)words : AdaptivePanel.WideRow(words, control));
            plate.Mark(Paint.Blue);
            return new ControlHalf(plate);
        }

        public static ControlHalf Other(Sketch<bool> scene, string title, string what, string tab, Action open)
        {
            scene.Opacity = Dimmed;
            var name = PageParts.Name(title, OtherSize);
            name.Opacity = Dimmed;
            var link = new SHLinkButton { Content = Arrow + tab, HorizontalAlignment = HorizontalAlignment.Left, Margin = PageParts.RowMargin };
            link.Click += (sender, arguments) => open();
            var words = PageParts.Stack(name, PageParts.Caption(what), link);
            words.VerticalAlignment = VerticalAlignment.Center;
            var plate = Framed(scene, words);
            plate.Background = Brushes.Transparent;
            plate.Mark(Hairline);
            return new ControlHalf(plate);
        }

        private static Plate Framed(Sketch<bool> scene, UIElement words)
        {
            return new Plate(new ScenePanel(scene, words)) { Padding = new Thickness(14, 10, 16, 10) };
        }
    }
}
