using System;
using System.Windows;
using System.Windows.Documents;
using System.Windows.Media;

namespace Pitrig.SimHub
{
    internal sealed class Pencil
    {
        private readonly FontFamily font;
        private readonly double pixels;

        public Pencil(FrameworkElement owner, DrawingContext context, double scale)
        {
            Context = context;
            Ink = (Brush)TextElement.GetForeground(owner).GetCurrentValueAsFrozen();
            font = TextElement.GetFontFamily(owner);
            pixels = VisualTreeHelper.GetDpi(owner).PixelsPerDip * Math.Max(1, scale);
        }

        public DrawingContext Context { get; }

        public Brush Ink { get; }

        public void Shape(Geometry shape, Brush fill, Pen edge = null)
        {
            Context.DrawGeometry(fill, edge, shape);
        }

        public void Box(double left, double top, double width, double height, double corner, Brush fill, Pen edge = null)
        {
            Context.DrawRoundedRectangle(fill, edge, new Rect(left, top, width, height), corner, corner);
        }

        public void Disc(double x, double y, double radius, Brush fill, Pen edge = null)
        {
            Oval(x, y, radius, radius, fill, edge);
        }

        public void Oval(double x, double y, double wide, double tall, Brush fill, Pen edge = null)
        {
            Context.DrawEllipse(fill, edge, new Point(x, y), wide, tall);
        }

        public void Faded(double opacity, Action draw)
        {
            Context.PushOpacity(opacity);
            draw();
            Context.Pop();
        }

        public void Placed(double x, double y, double scale, Action draw)
        {
            Context.PushTransform(new TranslateTransform(x, y));
            Context.PushTransform(new ScaleTransform(scale, scale));
            draw();
            Context.Pop();
            Context.Pop();
        }

        public void Write(string text, double x, double y, double size, Brush brush)
        {
            Write(Text(text, size, true, brush), new Point(x, y));
        }

        public void Write(FormattedText text, Point centre)
        {
            Context.DrawText(text, new Point(centre.X - text.Width / 2, centre.Y - text.Height / 2));
        }

        public FormattedText Text(string text, double size, bool strong, Brush brush)
        {
            var weight = strong ? FontWeights.SemiBold : FontWeights.Normal;
            return new FormattedText(text, FieldReader.Culture, FlowDirection.LeftToRight,
                new Typeface(font, FontStyles.Normal, weight, FontStretches.Normal), size, brush, pixels);
        }
    }
}
