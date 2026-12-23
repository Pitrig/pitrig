using System;
using System.Windows;
using System.Windows.Controls;

namespace Pitrig.SimHub
{
    internal sealed class HubBlock : StackPanel
    {
        public const double LinkHeight = 34;

        private const double Side = 116;
        private const double TileWidth = 262;

        private readonly Sketch<bool> emblem = Artwork.Emblem(Side);
        private readonly TextBlock name = PageParts.Name("Pitrig " + PluginVersion.Running, 16);
        private readonly TextBlock place = PageParts.Caption(UiText.StatusPluginPlace);
        private readonly TextBlock label = PageParts.Name(string.Empty, 14);
        private readonly StateLine state = new StateLine();
        private readonly Tile configurator;
        private Action run;

        public HubBlock()
        {
            name.TextAlignment = TextAlignment.Center;
            name.Margin = PageParts.RowMargin;
            place.TextAlignment = TextAlignment.Center;
            var line = new Grid();
            line.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
            line.ColumnDefinitions.Add(new ColumnDefinition());
            line.Children.Add(Icons.Of(Icons.Laptop, 24));
            var texts = PageParts.Stack(label, state);
            texts.Margin = new Thickness(10, 0, 0, 0);
            Grid.SetColumn(texts, 1);
            line.Children.Add(texts);
            configurator = new Tile(line, () => run?.Invoke())
            {
                MaxWidth = TileWidth,
                Margin = new Thickness(0, LinkHeight, 0, 0),
                HorizontalAlignment = HorizontalAlignment.Center,
                ToolTip = UiText.StatusOpenToChange
            };
            foreach (var child in new UIElement[] { emblem, name, place, configurator }) Children.Add(child);
        }

        public double Axis => emblem.Height / 2;

        public double EmblemWidth => emblem.Width;

        public double TileTop => DesiredSize.Height - configurator.DesiredSize.Height + LinkHeight;

        public double TileMiddle => (TileTop + DesiredSize.Height) / 2;

        public double TileShare => configurator.DesiredSize.Width;

        public void Resize(double scale)
        {
            emblem.Resize(Side * scale);
            InvalidateMeasure();
        }

        public void Show(StatusLine line)
        {
            run = line.Run;
            label.Text = line.Action;
            state.Show(line.Tone, line.Title);
        }
    }
}
