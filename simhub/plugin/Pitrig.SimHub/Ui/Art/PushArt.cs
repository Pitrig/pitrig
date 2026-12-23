using System.Windows;
using System.Windows.Media;

namespace Pitrig.SimHub
{
    internal struct PushFace
    {
        public string Text;
        public bool Lit;
    }

    internal static class PushArt
    {
        private const double Middle = 32;
        private const double TextSize = 17;
        private const double Glow = 0.28;

        private static readonly Size Picture = new Size(2 * Middle, 2 * Middle);
        private static readonly Brush Base = Paint.Solid(0xFF0B0C0E);
        private static readonly Brush Rim = Paint.Metal(0xFF5A5F6B, 0xFF24262C);
        private static readonly Brush Cap = Paint.Metal(0xFF33363E, 0xFF17181C);
        private static readonly Brush LitCap = Paint.Metal(0xFF7BE080, 0xFF2F8A35);
        private static readonly Brush Digits = Paint.Solid(0xFFF2F3F5);
        private static readonly Brush LitDigits = Paint.Solid(0xFF0C2410);
        private static readonly Pen Edge = Paint.Edge(Base, 1.5);

        public static Sketch<PushFace> Of(double size)
        {
            return new Sketch<PushFace>(Picture, size, new PushFace { Text = string.Empty }, Draw);
        }

        private static void Draw(Pencil pencil, PushFace face)
        {
            if (face.Lit) pencil.Faded(Glow, () => pencil.Disc(Middle, Middle, 31, PageParts.ToneBrush(Tone.Good)));
            pencil.Disc(Middle, Middle, 27, Base);
            pencil.Disc(Middle, Middle, 25.5, Rim);
            pencil.Disc(Middle, Middle, 19, face.Lit ? LitCap : Cap, Edge);
            pencil.Write(face.Text, Middle, Middle, TextSize, face.Lit ? LitDigits : Digits);
        }
    }
}
