using System.Windows;
using System.Windows.Media;

namespace Pitrig.SimHub
{
    internal static class Icons
    {
        public static readonly Geometry Refresh = Geometry.Parse(
            "M19.5 9A8 8 0 0 0 5 8L4 9.5M4 4.5V9.5H9M4.5 15A8 8 0 0 0 19 16L20 14.5M20 19.5V14.5H15");
        public static readonly Geometry Undo = Geometry.Parse("M4 5V10H9M4.6 10A8 8 0 1 1 4 13.5");
        public static readonly Geometry Laptop = Geometry.Parse("M5 5H19V15H5ZM2.5 19H21.5");
        public static readonly Geometry Warning = Geometry.Parse("M12 4L21 20H3ZM12 10V14.5M12 17.3V17.5");
        public static readonly Geometry Swap = Geometry.Parse("M7 4L3 8L7 12M3 8H18M17 12L21 16L17 20M21 16H6");
        public static readonly Geometry Right = Geometry.Parse("M5 12H19M13 6L19 12L13 18");
        public static readonly Geometry Drop = Geometry.Parse("M12 3C15.5 7.5 18 10.6 18 14A6 6 0 0 1 6 14C6 10.6 8.5 7.5 12 3Z");
        public static readonly Geometry Lap = Geometry.Parse(
            "M7 5H16A5 5 0 0 1 17 14.9L15 15.3A2 2 0 0 0 13.5 17.3V18A3 3 0 0 1 10.5 21H8A5 5 0 0 1 3 16V9A4 4 0 0 1 7 5ZM11 3V7");
        public static readonly Geometry Tyre = Geometry.Parse(
            Circle + "M7.5 12A4.5 4.5 0 1 1 16.5 12A4.5 4.5 0 1 1 7.5 12Z" +
            "M12 3V5M12 19V21M3 12H5M19 12H21M5.6 5.6L7 7M17 17L18.4 18.4M18.4 5.6L17 7M7 17L5.6 18.4");
        public static readonly Geometry Rain = Geometry.Parse(
            "M5.5 9.5A6.5 6.5 0 1 1 18.5 9.5A6.5 6.5 0 1 1 5.5 9.5ZM9.5 9.5A2.5 2.5 0 1 1 14.5 9.5A2.5 2.5 0 1 1 9.5 9.5Z" +
            "M6 18.5L5 21M12 18.5L11 21M18 18.5L17 21");
        public static readonly Geometry Disc = Geometry.Parse(
            Circle + "M9 12A3 3 0 1 1 15 12A3 3 0 1 1 9 12Z" +
            "M12 5.5V5.6M17 8V8.1M18.5 13V13.1M15 17.7V17.8M9 17.7V17.8M5.5 13V13.1M7 8V8.1");
        public static readonly Geometry Globe = Geometry.Parse(
            Circle + "M3 12H21M12 3C14.6 5.7 15.9 8.7 15.9 12S14.6 18.3 12 21C9.4 18.3 8.1 15.3 8.1 12S9.4 5.7 12 3Z");
        public static readonly Geometry Book = Geometry.Parse(
            "M12 6.5C10 4.8 7 4.2 3 4.5V18C7 17.7 10 18.3 12 20C14 18.3 17 17.7 21 18V4.5C17 4.2 14 4.8 12 6.5ZM12 6.5V20");
        public static readonly Geometry Code = Geometry.Parse("M8 7L3 12L8 17M16 7L21 12L16 17M13.5 5L10.5 19");
        public static readonly Geometry Chat = Geometry.Parse(
            "M5 5H19A1.5 1.5 0 0 1 20.5 6.5V14.5A1.5 1.5 0 0 1 19 16H12L7 20V16H5A1.5 1.5 0 0 1 3.5 14.5V6.5A1.5 1.5 0 0 1 5 5Z" +
            "M8.5 10.5V10.6M12 10.5V10.6M15.5 10.5V10.6");

        public static readonly Geometry Check = Geometry.Parse("M5 12.5L10 17.5L19 7.5");

        private const string Circle = "M3 12A9 9 0 1 1 21 12A9 9 0 1 1 3 12Z";
        private const double Thickness = 1.8;

        private static readonly Size Picture = new Size(24, 24);

        public static FrameworkElement Of(Geometry shape, double size, Brush brush = null)
        {
            return new Sketch<Brush>(Picture, size, brush, (pencil, ink) =>
                pencil.Shape(shape, null, Paint.Line(ink ?? pencil.Ink, Thickness)))
            {
                VerticalAlignment = VerticalAlignment.Center,
                IsHitTestVisible = false
            };
        }
    }
}
