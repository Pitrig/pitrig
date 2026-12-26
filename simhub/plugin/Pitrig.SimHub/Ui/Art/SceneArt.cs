using System;
using System.Windows;
using System.Windows.Media;

namespace Pitrig.SimHub
{
    internal static class SceneArt
    {
        public const double FullHeight = 108;

        private const string CarSample = "TC 7";
        private const int SamplePosition = 7;
        private const double BadgeSize = 13;
        private const double BadgeHeight = 21;
        private const double BadgePadding = 18;

        private static readonly Size Picture = new Size(186, FullHeight);
        private static readonly Brush CarInk = Paint.Solid(0xFF07131D);
        private static readonly Brush BoardInk = Paint.Solid(0xFF0C2410);
        private static readonly BoardFace Screen = new BoardFace { Screen = BoardScreen.Live, Gear = "4", Lit = 7 };
        private static readonly PushFace Button = new PushFace { Text = "4", Lit = true };
        private static readonly KnobFace Knob = KnobFace.Sample(SamplePosition);

        public static Sketch<bool> Board()
        {
            return Of(DrawBoard);
        }

        public static Sketch<bool> Car()
        {
            return Of(DrawCar);
        }

        public static double WidthAt(double height)
        {
            return height * Picture.Width / Picture.Height;
        }

        private static Sketch<bool> Of(Action<Pencil, bool> draw)
        {
            return new Sketch<bool>(Picture, FullHeight, true, draw);
        }

        private static void DrawBoard(Pencil pencil, bool shown)
        {
            pencil.Placed(23, 4, 0.65, () => BoardArt.DrawWide(pencil, Screen));
            pencil.Placed(0, 50, 0.9, () => PushArt.Draw(pencil, Button));
            DrawBadge(pencil, UiText.ButtonsStripSample, ActionArt.Lit, BoardInk);
        }

        private static void DrawCar(Pencil pencil, bool shown)
        {
            pencil.Placed(43, 4, 0.65, () => MonitorArt.Draw(pencil, true));
            var angle = KnobArt.AngleOf(SamplePosition, Knob.Places);
            pencil.Placed(-10, 24, 0.44, () => new KnobArt(pencil, Knob).Draw(angle, angle));
            DrawBadge(pencil, CarSample, ActionArt.Turning, CarInk);
        }

        private static void DrawBadge(Pencil pencil, string words, Brush paper, Brush ink)
        {
            var text = pencil.Text(words, BadgeSize, true, ink);
            var width = text.Width + BadgePadding;
            pencil.Box(Picture.Width - width, 0, width, BadgeHeight, 7, paper);
            pencil.Write(text, new Point(Picture.Width - width / 2, BadgeHeight / 2));
        }
    }
}
