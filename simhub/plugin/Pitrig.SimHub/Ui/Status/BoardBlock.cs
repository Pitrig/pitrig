using System;
using System.Windows;
using System.Windows.Controls;

namespace Pitrig.SimHub
{
    internal sealed class BoardBlock : Panel
    {
        public const double PictureWidth = 278;
        public const double Gap = 22;

        private const double PictureHeight = 178;
        private const double PlugEdge = 3.0 / 160;

        private readonly TextBlock title = PageParts.Name(string.Empty, 16);
        private readonly TextBlock place = PageParts.Caption(string.Empty);
        private readonly StackPanel facts = new StackPanel { Orientation = Orientation.Horizontal, Margin = PageParts.RowMargin };
        private readonly TextBlock values = Number();
        private readonly TextBlock speed = Number();
        private readonly Advice note = new Advice { Margin = new Thickness(0, 4, 0, 0) };
        private readonly Advice update = new Advice { Margin = PageParts.RowMargin };
        private readonly StackPanel texts;
        private Sketch<BoardFace> picture;
        private BoardShape shape;
        private double scale = 1;

        public BoardBlock(BoardView view)
        {
            Port = view.Port;
            facts.Children.Add(Fact(values, UiText.StatusValues));
            facts.Children.Add(Fact(speed, UiText.StatusSpeed));
            texts = PageParts.Stack(title, place, facts, note, update);
            Children.Add(texts);
            Draw(view.Shape);
            Show(view);
        }

        public string Port { get; }

        public double Plug => picture.Height * PlugEdge;

        public void Resize(double next)
        {
            scale = next;
            picture.Resize(PictureHeight * scale);
            InvalidateMeasure();
        }

        public void Show(BoardView view)
        {
            if (view.Shape != shape) Draw(view.Shape);
            picture.Show(view.Face);
            title.Text = view.Title;
            place.Text = view.Place ?? string.Empty;
            place.Visibility = Seen(view.Place != null);
            values.Text = view.Values ?? string.Empty;
            speed.Text = view.Speed ?? string.Empty;
            facts.Visibility = Seen(view.Values != null);
            note.Show(view.Note);
            update.Show(view.Update);
        }

        protected override Size MeasureOverride(Size available)
        {
            picture.Measure(available);
            var left = (PictureWidth + Gap) * scale;
            texts.Measure(new Size(Math.Max(0, available.Width - left), double.PositiveInfinity));
            return new Size(left + texts.DesiredSize.Width, Math.Max(picture.DesiredSize.Height, texts.DesiredSize.Height));
        }

        protected override Size ArrangeOverride(Size final)
        {
            var left = (PictureWidth + Gap) * scale;
            picture.Arrange(new Rect(0, (final.Height - picture.Height) / 2, picture.Width, picture.Height));
            texts.Arrange(new Rect(left, (final.Height - texts.DesiredSize.Height) / 2, Math.Max(0, final.Width - left),
                texts.DesiredSize.Height));
            return final;
        }

        private void Draw(BoardShape next)
        {
            if (picture != null) Children.Remove(picture);
            shape = next;
            picture = BoardArt.Of(shape, PictureHeight * scale);
            Children.Add(picture);
        }

        private static Visibility Seen(bool seen)
        {
            return seen ? Visibility.Visible : Visibility.Collapsed;
        }

        private static TextBlock Number()
        {
            var number = PageParts.Name(string.Empty, 23);
            number.TextWrapping = TextWrapping.NoWrap;
            return number;
        }

        private static UIElement Fact(TextBlock number, string label)
        {
            var fact = PageParts.Stack(number, PageParts.Caption(label));
            fact.Margin = new Thickness(0, 0, 26, 0);
            return fact;
        }
    }
}
