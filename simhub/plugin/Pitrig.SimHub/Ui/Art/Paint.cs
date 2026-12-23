using System.Windows;
using System.Windows.Media;

namespace Pitrig.SimHub
{
    internal static class Paint
    {
        public static readonly Brush Blue = Solid(0xFF3BA7FF);

        private const uint Neutral = 0x808080;

        public static Brush Solid(uint color)
        {
            var brush = new SolidColorBrush(ColorOf(color));
            brush.Freeze();
            return brush;
        }

        public static Brush Veil(byte alpha)
        {
            return Solid((uint)alpha << 24 | Neutral);
        }

        public static Brush Down(uint top, uint bottom)
        {
            return Blend(top, bottom, new Point(0, 0), new Point(0, 1));
        }

        public static Brush Across(uint left, uint right)
        {
            return Blend(left, right, new Point(0, 0), new Point(1, 0));
        }

        public static Brush Metal(uint light, uint dark)
        {
            return Blend(light, dark, new Point(0.2, 0), new Point(0.8, 1));
        }

        public static Brush Slope(uint light, uint dark)
        {
            return Blend(light, dark, new Point(0, 0), new Point(1, 1));
        }

        public static Pen Edge(uint color, double thickness)
        {
            return Edge(Solid(color), thickness);
        }

        public static Pen Edge(Brush brush, double thickness)
        {
            var pen = new Pen(brush, thickness);
            pen.Freeze();
            return pen;
        }

        public static Pen Line(Brush brush, double thickness)
        {
            var pen = new Pen(brush, thickness)
            {
                StartLineCap = PenLineCap.Round,
                EndLineCap = PenLineCap.Round,
                LineJoin = PenLineJoin.Round
            };
            pen.Freeze();
            return pen;
        }

        public static Pen Dashes(Brush brush, double thickness, double dash, double gap)
        {
            var pen = new Pen(brush, thickness)
            {
                DashStyle = new DashStyle(new[] { dash / thickness, gap / thickness }, 0),
                DashCap = PenLineCap.Flat
            };
            pen.Freeze();
            return pen;
        }

        public static Geometry Slant(double width, double height)
        {
            var slant = new StreamGeometry();
            using (var path = slant.Open())
            {
                path.BeginFigure(new Point(0, 0), true, true);
                path.LineTo(new Point(width, 0), false, false);
                path.LineTo(new Point(width / 2, height), false, false);
                path.LineTo(new Point(0, height), false, false);
            }
            slant.Freeze();
            return slant;
        }

        public static Color ColorOf(uint color)
        {
            return Color.FromArgb((byte)(color >> 24), (byte)(color >> 16), (byte)(color >> 8), (byte)color);
        }

        private static Brush Blend(uint from, uint to, Point start, Point end)
        {
            var brush = new LinearGradientBrush(ColorOf(from), ColorOf(to), start, end);
            brush.Freeze();
            return brush;
        }
    }
}
