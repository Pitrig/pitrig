using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Shapes;
using SimHub.Plugins.Styles;

namespace Pitrig.SimHub
{
    internal enum Tone
    {
        Good,
        Waiting,
        Elsewhere,
        Problem,
        Idle
    }

    internal static class PageParts
    {
        public static readonly Thickness RowMargin = new Thickness(0, 6, 0, 0);
        public static readonly Thickness BlockMargin = new Thickness(0, 12, 0, 0);

        private const double DotSize = 10;
        private const double CaptionOpacity = 0.7;
        private const double PageLimit = 1480;
        private const double PartGap = 12;
        private const double IconSize = 22;
        private const double IconGap = 9;

        private static readonly Brush[] ToneBrushes =
        {
            Solid(0x4C, 0xAF, 0x50),
            Solid(0xFF, 0xB3, 0x00),
            Solid(0xA1, 0x5C, 0xF7),
            Solid(0xE5, 0x39, 0x35),
            Solid(0x9E, 0x9E, 0x9E)
        };

        public static Brush ProblemBrush => ToneBrush(Tone.Problem);

        public static TabItem Tab(string header, UIElement content)
        {
            var page = new Border { Padding = new Thickness(4, 8, 16, 16), Child = content };
            return new SHTabItem
            {
                Header = header,
                Content = new ScrollViewer { VerticalScrollBarVisibility = ScrollBarVisibility.Auto, Content = page }
            };
        }

        public static UIElement Page(params UIElement[] parts)
        {
            foreach (var part in parts.Skip(1).OfType<FrameworkElement>()) part.Margin = new Thickness(0, PartGap, 0, 0);
            var page = new Grid();
            page.ColumnDefinitions.Add(new ColumnDefinition { MaxWidth = PageLimit });
            page.Children.Add(Stack(parts));
            return page;
        }

        public static TextBlock Name(string text, double size)
        {
            return new TextBlock { Text = text, FontSize = size, FontWeight = FontWeights.SemiBold, TextWrapping = TextWrapping.Wrap };
        }

        public static StackPanel Label(string title, params UIElement[] details)
        {
            var label = Stack(new TextBlock { Text = title, FontWeight = FontWeights.SemiBold, TextWrapping = TextWrapping.Wrap });
            label.VerticalAlignment = VerticalAlignment.Center;
            foreach (var detail in details) label.Children.Add(detail);
            return label;
        }

        public static FrameworkElement Titled(Geometry icon, string title, params UIElement[] details)
        {
            var picture = Icons.Of(icon, IconSize);
            picture.Opacity = CaptionOpacity;
            return Beside(picture, IconGap, Label(title, details));
        }

        public static FrameworkElement Beside(FrameworkElement picture, double gap, UIElement rest)
        {
            var line = new Grid { VerticalAlignment = VerticalAlignment.Center };
            line.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
            line.ColumnDefinitions.Add(new ColumnDefinition());
            picture.Margin = new Thickness(0, 0, gap, 0);
            Grid.SetColumn(rest, 1);
            line.Children.Add(picture);
            line.Children.Add(rest);
            return line;
        }

        public static StackPanel Stack(params UIElement[] children)
        {
            var stack = new StackPanel();
            foreach (var child in children) stack.Children.Add(child);
            return stack;
        }

        public static SHSection Section(string title, params UIElement[] children)
        {
            return new SHSection { Title = title, Content = Stack(children), Margin = BlockMargin };
        }

        public static TextBlock Text(string text)
        {
            return new TextBlock { Text = text, TextWrapping = TextWrapping.Wrap, Margin = RowMargin };
        }

        public static TextBlock Caption(string text)
        {
            var caption = Text(text);
            caption.Opacity = CaptionOpacity;
            caption.Margin = new Thickness(0, 2, 0, 0);
            return caption;
        }

        public static Brush ToneBrush(Tone tone)
        {
            return ToneBrushes[(int)tone];
        }

        public static Ellipse Dot()
        {
            return new Ellipse { Width = DotSize, Height = DotSize, VerticalAlignment = VerticalAlignment.Top };
        }

        public static Button Link(string text, string address)
        {
            var link = new SHLinkButton
            {
                Content = text,
                ToolTip = address,
                HorizontalAlignment = HorizontalAlignment.Left,
                Margin = new Thickness(0, 2, 0, 2)
            };
            link.Click += (sender, arguments) => ConfiguratorApp.Start(address);
            return link;
        }

        public static Button ConfiguratorButton(string label = null)
        {
            var button = new SHButtonSecondary
            {
                HorizontalAlignment = HorizontalAlignment.Left,
                VerticalAlignment = VerticalAlignment.Center,
                Content = label
            };
            if (label == null)
            {
                button.Loaded += (sender, arguments) =>
                    button.Content = ConfiguratorApp.Find() == null ? UiText.PartsGetConfigurator : UiText.PartsOpenConfigurator;
            }
            button.Click += (sender, arguments) => ConfiguratorApp.Open(ConfiguratorApp.Find());
            return button;
        }

        private static Brush Solid(byte red, byte green, byte blue)
        {
            var brush = new SolidColorBrush(Color.FromRgb(red, green, blue));
            brush.Freeze();
            return brush;
        }
    }
}
