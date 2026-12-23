using System;
using System.Windows;
using System.Windows.Media;

namespace Pitrig.SimHub
{
    internal enum BoardShape
    {
        Wide,
        Square,
        Bare,
        Unknown,
        Missing
    }

    internal enum BoardScreen
    {
        Dark,
        Ready,
        Live,
        Warning
    }

    internal struct BoardFace
    {
        public BoardScreen Screen;
        public string Gear;
        public int Lit;
        public bool Alarmed;
    }

    internal static class BoardArt
    {
        private const string NoGear = "–";
        private const double Waiting = 0.35;
        private const double Outline = 0.45;

        private static readonly Size WidePicture = new Size(250, 160);
        private static readonly Size SquarePicture = new Size(170, 160);
        private static readonly Brush Case = Paint.Down(0xFF2B2E35, 0xFF0D0E11);
        private static readonly Brush Plug = Paint.Solid(0xFF8A909D);
        private static readonly Brush Shadow = Paint.Solid(0x73000000);
        private static readonly Brush Glass = Paint.Solid(0xFF060708);
        private static readonly Brush Glare = Paint.Solid(0x0AFFFFFF);
        private static readonly Brush Chip = Paint.Solid(0xFF15171B);
        private static readonly Brush Light = Paint.Solid(0x99FFFFFF);
        private static readonly Brush Dim = Paint.Solid(0x59FFFFFF);
        private static readonly Brush Circuit = Paint.Slope(0xFF1B3A2C, 0xFF0F231B);
        private static readonly Brush Shield = Paint.Metal(0xFFB9BEC8, 0xFF6D7380);
        private static readonly Brush Pads = Paint.Solid(0xFFD8B25A);
        private static readonly Brush[] Marks = { Paint.Solid(0xFF3BA7FF), Paint.Solid(0xFFFFC400), Paint.Solid(0xFF35C46A) };
        private static readonly Pen Rim = Paint.Edge(Paint.Down(0xFF7C828F, 0xFF2C3038), 1.3);
        private static readonly Pen Alarm = Paint.Edge(PageParts.ToneBrush(Tone.Problem), 2.5);
        private static readonly Pen Sign = Paint.Line(PageParts.ToneBrush(Tone.Waiting), 6);
        private static readonly Geometry Triangle = Geometry.Parse("M0-30L34 28H-34ZM0-9V9M0 18V18.5");
        private static readonly Geometry Socket = Geometry.Parse("M-14-34V-18M14-34V-18M-24-18H24V-6A24 24 0 0 1-24-6ZM0 18V36");

        public static Sketch<BoardFace> Of(BoardShape shape, double height)
        {
            var picture = shape == BoardShape.Square ? SquarePicture : WidePicture;
            return new Sketch<BoardFace>(picture, height, default(BoardFace), DrawingOf(shape));
        }

        private static Action<Pencil, BoardFace> DrawingOf(BoardShape shape)
        {
            switch (shape)
            {
                case BoardShape.Square: return DrawSquare;
                case BoardShape.Bare: return DrawBare;
                case BoardShape.Unknown: return (pencil, face) => DrawOutline(pencil, null);
                case BoardShape.Missing: return (pencil, face) => DrawOutline(pencil, Socket);
                default: return DrawWide;
            }
        }

        private static void DrawWide(Pencil pencil, BoardFace face)
        {
            DrawCase(pencil, 12, 232, face.Alarmed);
            pencil.Placed(25, 18.5, 1, () => DrawScreen(pencil, face, 206, 121, WideValues));
        }

        private static void DrawSquare(Pencil pencil, BoardFace face)
        {
            DrawCase(pencil, 16, 146, face.Alarmed);
            pencil.Placed(33, 23, 1, () => DrawScreen(pencil, face, 112, 112, SquareValues));
        }

        private static void DrawCase(Pencil pencil, double left, double width, bool alarmed)
        {
            pencil.Oval(left + width / 2, 153, width / 2 - 6, 6, Shadow);
            pencil.Box(left - 9, 70, 12, 18, 3, Plug);
            pencil.Box(left, 6, width, 146, 11, Case, alarmed ? Alarm : Rim);
        }

        private static void DrawScreen(Pencil pencil, BoardFace face, double width, double height, Action<Pencil, BoardFace> values)
        {
            pencil.Box(0, 0, width, height, 0, Glass);
            if (face.Screen == BoardScreen.Live) values(pencil, face);
            if (face.Screen == BoardScreen.Ready) pencil.Faded(Waiting, () => values(pencil, face));
            if (face.Screen == BoardScreen.Warning) pencil.Placed(width / 2, height / 2, 1, () => pencil.Shape(Triangle, null, Sign));
            pencil.Shape(Paint.Slant(width * 0.55, height), Glare);
        }

        private static void WideValues(Pencil pencil, BoardFace face)
        {
            for (var light = 0; light < LightsArt.Count; light += 1) DrawLight(pencil, light, light < face.Lit, 7 + 16 * light, 13);
            pencil.Write(face.Gear ?? NoGear, 103, 53, 58, Brushes.White);
            pencil.Box(8, 27, 48, 9, 3, Light);
            pencil.Box(8, 45, 34, 9, 3, LightsArt.ColorOf(0));
            pencil.Box(8, 63, 22, 9, 3, Dim);
            foreach (var x in new[] { 155, 181 })
            {
                pencil.Box(x, 25, 15, 24, 4, LightsArt.ColorOf(0));
                pencil.Box(x, 55, 15, 24, 4, LightsArt.ColorOf(0));
            }
            for (var chip = 0; chip < Marks.Length; chip += 1) DrawChip(pencil, 8 + 66 * chip, 94, 58, Marks[chip]);
        }

        private static void SquareValues(Pencil pencil, BoardFace face)
        {
            for (var index = 0; index < 8; index += 1)
            {
                var light = index * LightsArt.Count / 8;
                DrawLight(pencil, light, light < face.Lit, 6 + 12.7 * index, 10);
            }
            pencil.Write(face.Gear ?? NoGear, 56, 48, 54, Brushes.White);
            DrawChip(pencil, 6, 86, 47, Marks[0]);
            DrawChip(pencil, 59, 86, 47, Marks[1]);
        }

        private static void DrawLight(Pencil pencil, int light, bool lit, double left, double width)
        {
            var color = LightsArt.ColorOf(light);
            if (lit) pencil.Box(left, 7, width, 7, 2, color);
            else pencil.Faded(LightsArt.Unlit, () => pencil.Box(left, 7, width, 7, 2, color));
        }

        private static void DrawChip(Pencil pencil, double left, double top, double width, Brush mark)
        {
            pencil.Box(left, top, width, 19, 4, Chip);
            pencil.Box(left, top, 3, 19, 0, mark);
            pencil.Box(left + 13, top + 6, width - 25, 7, 3, Light);
        }

        private static void DrawBare(Pencil pencil, BoardFace face)
        {
            pencil.Oval(128, 137, 110, 6, Shadow);
            pencil.Box(3, 65, 14, 20, 3, Plug);
            pencil.Box(12, 28, 232, 94, 6, Circuit, face.Alarmed ? Alarm : Rim);
            for (var pad = 0; pad < 20; pad += 1)
            {
                pencil.Disc(28 + 10.4 * pad, 36, 2.6, Pads);
                pencil.Disc(28 + 10.4 * pad, 114, 2.6, Pads);
            }
            pencil.Box(150, 47, 78, 56, 3, Shield);
            pencil.Box(96, 58, 34, 34, 2, Glass);
            for (var light = 0; light < 3; light += 1)
            {
                var y = 60 + 15 * light;
                var color = LightsArt.ColorOf(4 * light);
                if (face.Lit > 4 * light) pencil.Disc(60, y, 5, color);
                else pencil.Faded(LightsArt.Unlit, () => pencil.Disc(60, y, 5, color));
            }
        }

        private static void DrawOutline(Pencil pencil, Geometry sign)
        {
            pencil.Faded(Outline, () =>
            {
                pencil.Box(12, 6, 232, 146, 11, null, Paint.Dashes(pencil.Ink, 2, 7, 7));
                if (sign == null) pencil.Write("?", 128, 78, 62, pencil.Ink);
                else pencil.Placed(128, 78, 1, () => pencil.Shape(sign, null, Paint.Line(pencil.Ink, 5)));
            });
        }
    }
}
