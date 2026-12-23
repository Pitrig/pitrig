using System.Windows;
using System.Windows.Media;

namespace Pitrig.SimHub
{
    internal enum Deed
    {
        None,
        NextScreen,
        PreviousScreen,
        Screen,
        HomeScreen,
        NextPage,
        PreviousPage,
        Page,
        Dismiss,
        Brighter,
        Dimmer,
        Lights,
        LightsBrighter,
        LightsDimmer
    }

    internal struct ActionFace
    {
        public Deed Deed;
        public Brush Ink;
    }

    internal static class ActionArt
    {
        public static readonly Brush Plain = Paint.Solid(0xFFF2F3F5);
        public static readonly Brush Lit = Paint.Solid(0xFF7DDB81);
        public static readonly Brush Turning = Paint.Solid(0xFF8FCBFF);

        private const double Stroke = 2.6;
        private const double Middle = 21;

        private static readonly Size Picture = new Size(64, 42);
        private static readonly Brush Glass = Paint.Solid(0xFF0B0C0E);
        private static readonly Brush Quiet = Paint.Solid(0xFF3A3E47);
        private static readonly Brush Grey = Paint.Solid(0xFF7D838F);
        private static readonly Pen Frame = Paint.Edge(Grey, 1.5);
        private static readonly int[] Row = { 0, 1, 5, 9, 11 };

        private static readonly Geometry Right = Geometry.Parse("M36 21H53M47 15L53 21L47 27");
        private static readonly Geometry Left = Geometry.Parse("M28 21H11M17 15L11 21L17 27");
        private static readonly Geometry House = Geometry.Parse("M20 22L32 11L44 22M24 19V31H40V19");
        private static readonly Geometry Forward = Geometry.Parse("M30 26L35 29L30 32");
        private static readonly Geometry Backward = Geometry.Parse("M34 26L29 29L34 32");
        private static readonly Geometry Cross = Geometry.Parse("M28 17L36 25M36 17L28 25");
        private static readonly Geometry Dash = Geometry.Parse("M24 21H40");
        private static readonly Geometry Beams = Geometry.Parse("M25 9V11.5M25 30.5V33M13 21H15.5M34.5 21H37");
        private static readonly Geometry MoreBeams = Geometry.Parse(
            "M16.5 12.5L18.3 14.3M31.7 27.7L33.5 29.5M33.5 12.5L31.7 14.3M18.3 27.7L16.5 29.5");
        private static readonly Geometry Plus = Geometry.Parse("M48 16V26M43 21H53");
        private static readonly Geometry Minus = Geometry.Parse("M43 21H53");

        public static Sketch<ActionFace> Of(double height)
        {
            return new Sketch<ActionFace>(Picture, height, new ActionFace { Ink = Plain }, Draw);
        }

        private static void Draw(Pencil pencil, ActionFace face)
        {
            var line = Paint.Line(face.Ink, Stroke);
            pencil.Box(1.5, 1.5, 61, 39, 5, Glass, Frame);
            switch (face.Deed)
            {
                case Deed.NextScreen:
                    pencil.Box(7, 7, 22, 28, 2, Quiet);
                    pencil.Shape(Right, null, line);
                    break;
                case Deed.PreviousScreen:
                    pencil.Box(35, 7, 22, 28, 2, Quiet);
                    pencil.Shape(Left, null, line);
                    break;
                case Deed.Screen:
                    pencil.Box(7, 7, 50, 28, 2, null, Paint.Edge(face.Ink, 2));
                    pencil.Box(13, 13, 20, 5, 2, Quiet);
                    pencil.Box(13, 23, 38, 5, 2, Quiet);
                    break;
                case Deed.HomeScreen:
                    pencil.Shape(House, null, line);
                    break;
                case Deed.NextPage:
                    DrawBlock(pencil, face.Ink);
                    pencil.Shape(Forward, null, line);
                    break;
                case Deed.PreviousPage:
                    DrawBlock(pencil, face.Ink);
                    pencil.Shape(Backward, null, line);
                    break;
                case Deed.Page:
                    DrawBlock(pencil, face.Ink);
                    pencil.Disc(32, 29, 2.6, face.Ink);
                    break;
                case Deed.Dismiss:
                    pencil.Box(15, 9, 34, 24, 3, null, Paint.Edge(face.Ink, 2));
                    pencil.Shape(Cross, null, line);
                    break;
                case Deed.Brighter:
                    pencil.Disc(25, Middle, 5.5, face.Ink);
                    pencil.Shape(Beams, null, line);
                    pencil.Shape(MoreBeams, null, line);
                    pencil.Shape(Plus, null, line);
                    break;
                case Deed.Dimmer:
                    pencil.Disc(25, Middle, 5.5, null, line);
                    pencil.Shape(Beams, null, line);
                    pencil.Shape(Minus, null, line);
                    break;
                case Deed.Lights:
                    DrawLights(pencil, Row.Length);
                    break;
                case Deed.LightsBrighter:
                    DrawLights(pencil, 3);
                    pencil.Shape(Plus, null, line);
                    break;
                case Deed.LightsDimmer:
                    pencil.Faded(0.45, () => DrawLights(pencil, 3));
                    pencil.Shape(Minus, null, line);
                    break;
                default:
                    pencil.Shape(Dash, null, Paint.Line(Grey, Stroke));
                    break;
            }
        }

        private static void DrawBlock(Pencil pencil, Brush ink)
        {
            pencil.Box(7, 7, 50, 13, 2, Quiet);
            pencil.Box(7, 23, 50, 12, 2, null, Paint.Edge(ink, 2));
        }

        private static void DrawLights(Pencil pencil, int count)
        {
            for (var light = 0; light < count; light += 1) pencil.Disc(12 + 10 * light, Middle, 4, LightsArt.ColorOf(Row[light]));
        }
    }
}
