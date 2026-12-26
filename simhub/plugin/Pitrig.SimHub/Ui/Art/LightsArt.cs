using System;
using System.Windows;
using System.Windows.Media;

namespace Pitrig.SimHub
{
    internal static class LightsArt
    {
        public const int Count = 12;
        public const double Unlit = 0.2;

        private const double Full = 100;
        private const double Pitch = 22;
        private const double Inset = 16;
        private const double Radius = 8;

        private static readonly Size Picture = new Size(Pitch * (Count - 1) + 2 * Inset, 2 * Inset);
        private static readonly Brush Housing = Paint.Solid(0xFF0C0D0F);
        private static readonly Brush Green = Paint.Solid(0xFF4CAF50);
        private static readonly Brush Yellow = Paint.Solid(0xFFFFD21F);
        private static readonly Brush Red = Paint.Solid(0xFFFF5148);
        private static readonly Brush Blue = Paint.Solid(0xFF4AA8FF);

        public static Brush ColorOf(int light)
        {
            return light < 4 ? Green : light < 8 ? Yellow : light < 11 ? Red : Blue;
        }

        public static int LitAt(double progress)
        {
            return (int)Math.Max(0, Math.Min(Count, progress / Full * Count));
        }

        public static Sketch<int> Strip()
        {
            return new Sketch<int>(Picture, Picture.Height, 0, DrawStrip);
        }

        private static void DrawStrip(Pencil pencil, int lit)
        {
            pencil.Box(0, 0, Picture.Width, Picture.Height, Inset, Housing);
            for (var light = 0; light < Count; light += 1)
            {
                var x = Inset + Pitch * light;
                var color = ColorOf(light);
                if (light < lit) pencil.Disc(x, Inset, Radius, color);
                else pencil.Faded(Unlit, () => pencil.Disc(x, Inset, Radius, color));
            }
        }
    }
}
