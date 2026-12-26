using System.Windows;
using System.Windows.Media;

namespace Pitrig.SimHub
{
    internal struct StepFace
    {
        public int Number;
        public bool Done;
        public bool Present;
    }

    internal static class StepArt
    {
        private const double Middle = 15;
        private const double TextSize = 15;
        private const double Quiet = 0.6;

        private static readonly Size Picture = new Size(2 * Middle, 2 * Middle);
        private static readonly Brush Ink = Paint.Solid(0xFF07131D);
        private static readonly Pen Tick = Paint.Line(Ink, 2.8);

        public static Sketch<StepFace> Of(double size, int number)
        {
            return new Sketch<StepFace>(Picture, size, new StepFace { Number = number }, Draw);
        }

        private static void Draw(Pencil pencil, StepFace face)
        {
            if (face.Done)
            {
                pencil.Disc(Middle, Middle, Middle, PageParts.ToneBrush(Tone.Good));
                pencil.Placed(5.4, 5.2, 0.8, () => pencil.Shape(Icons.Check, null, Tick));
                return;
            }
            if (face.Present)
            {
                pencil.Disc(Middle, Middle, Middle, Paint.Blue);
                DrawNumber(pencil, face.Number, Ink);
                return;
            }
            pencil.Faded(Quiet, () =>
            {
                pencil.Disc(Middle, Middle, Middle - 1, null, Paint.Edge(pencil.Ink, 2));
                DrawNumber(pencil, face.Number, pencil.Ink);
            });
        }

        private static void DrawNumber(Pencil pencil, int number, Brush ink)
        {
            pencil.Write(KnobLook.Whole(number), Middle, Middle, TextSize, ink);
        }
    }
}
