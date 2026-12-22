using System;
using System.Windows;
using System.Windows.Media;

namespace Pitrig.SimHub
{
    internal sealed class KnobArt
    {
        public const double Side = 200;
        public const double FirstAngle = -165;

        private const double FullSweep = 330;
        private const double Middle = Side / 2;
        private const double RingRadius = 69;
        private const double RingThickness = 4;
        private const double LabelRadius = 86;
        private const double BodyRadius = 60;
        private const double KnurlRadius = 55.5;
        private const double KnurlThickness = 7;
        private const double KnurlNotches = 40;
        private const double CapRadius = 51;
        private const double FaceRadius = 40;
        private const double LampHeight = 24;
        private const double LampPadding = 11;
        private const double GlowMargin = 5;
        private const double DotRadius = 7;
        private const double PlusReach = 17;
        private const double PlusDashes = 28;
        private const double Faint = 0.18;
        private const double Muted = 0.65;
        private const double Unreachable = 0.3;
        private const double Unsure = 0.35;

        private static readonly Brush Body = KnobLook.Solid(0xFF, 0x08, 0x09, 0x0A);
        private static readonly Brush DarkText = KnobLook.Solid(0xFF, 0x0D, 0x0E, 0x11);
        private static readonly Brush Shadow = Shade(new Point(0.5, 0.5), 0x99, 0x00);
        private static readonly Brush Cap = Metal(Color.FromRgb(0x45, 0x49, 0x53), Color.FromRgb(0x1C, 0x1E, 0x23));
        private static readonly Brush Face = Metal(Color.FromRgb(0x10, 0x11, 0x14), Color.FromRgb(0x22, 0x24, 0x2A));
        private static readonly Pen Edge = Line(Metal(Color.FromRgb(0x8A, 0x90, 0x9D), Color.FromRgb(0x2A, 0x2D, 0x34)), 1.2);
        private static readonly Pen Knurl = Notched();

        private readonly DrawingContext context;
        private readonly KnobFace face;
        private readonly Brush ink;
        private readonly FontFamily font;
        private readonly double pixels;

        public KnobArt(DrawingContext context, KnobFace face, Brush ink, FontFamily font, double pixels)
        {
            this.context = context;
            this.face = face;
            this.ink = ink;
            this.font = font;
            this.pixels = pixels;
        }

        public static double AngleOf(int position, int places)
        {
            return places < 2 || position < 1 ? FirstAngle : FirstAngle + FullSweep * (position - 1) / (places - 1);
        }

        public void Draw(double angle, double lit)
        {
            if (face.Adding)
            {
                DrawPlus();
                return;
            }
            if (face.Learning) DrawFound();
            else DrawScale(angle, lit);
            context.DrawEllipse(Shadow, null, new Point(Middle, Middle + 3), BodyRadius + 8, BodyRadius + 8);
            context.DrawEllipse(Body, null, new Point(Middle, Middle), BodyRadius, BodyRadius);
            DrawTurning(angle);
            DrawCentre();
        }

        private void DrawPlus()
        {
            context.PushOpacity(Unreachable);
            context.DrawEllipse(null, Dashed(ink, 2, BodyRadius, PlusDashes), new Point(Middle, Middle), BodyRadius, BodyRadius);
            context.Pop();
            context.PushOpacity(Muted);
            context.DrawLine(Line(ink, RingThickness), new Point(Middle, Middle - PlusReach), new Point(Middle, Middle + PlusReach));
            context.DrawLine(Line(ink, RingThickness), new Point(Middle - PlusReach, Middle), new Point(Middle + PlusReach, Middle));
            context.Pop();
        }

        private void DrawFound()
        {
            for (var place = 1; place <= face.Places; place += 1)
            {
                var found = place <= face.Found;
                if (!found) context.PushOpacity(Unreachable);
                context.DrawEllipse(found ? face.Accent : null, Line(found ? face.Accent : ink, 2),
                    At(LabelRadius - DotRadius, AngleOf(place, face.Places)), DotRadius, DotRadius);
                if (!found) context.Pop();
            }
        }

        private void DrawScale(double angle, double lit)
        {
            context.PushOpacity(Faint);
            context.DrawGeometry(null, Line(ink, RingThickness), Arc(FirstAngle, FirstAngle + FullSweep));
            context.Pop();
            if (face.Lit > 0) DrawLevel(angle, lit);
            for (var place = 1; place <= face.Places; place += 1) DrawLabel(place);
        }

        private void DrawLevel(double angle, double lit)
        {
            var pointer = AngleOf(face.Position, face.Places);
            if (face.Sure && face.Lit != face.Position && Math.Abs(pointer - lit) > 1)
            {
                context.PushOpacity(Unreachable);
                context.DrawGeometry(null, Line(face.Accent, RingThickness), Arc(Math.Min(pointer, lit), Math.Max(pointer, lit)));
                context.Pop();
            }
            if (lit - FirstAngle > 1) context.DrawGeometry(null, Line(face.Accent, RingThickness), Arc(FirstAngle, lit));
        }

        private void DrawLabel(int place)
        {
            var centre = At(LabelRadius, AngleOf(place, face.Places));
            var lit = place == face.Lit;
            var pointed = place == face.Position && face.Sure;
            var label = face.Labels[place - 1];
            if (label.Length == 0 || face.Small && place % 2 == 0 && !lit && !pointed)
            {
                context.PushOpacity(Unreachable);
                context.DrawEllipse(ink, null, centre, 1.6, 1.6);
                context.Pop();
                return;
            }
            var text = Text(label, face.Small ? 11.5 : 14, lit || pointed, lit ? DarkText : ink);
            if (lit) DrawLamp(centre, Math.Max(LampHeight, text.Width + LampPadding));
            var opacity = lit || pointed ? 1 : place > face.Reachable ? Unreachable : Muted;
            context.PushOpacity(opacity);
            Write(text, centre);
            context.Pop();
        }

        private void DrawLamp(Point centre, double width)
        {
            var lamp = new Rect(centre.X - width / 2, centre.Y - LampHeight / 2, width, LampHeight);
            var glow = new Rect(lamp.X - GlowMargin, lamp.Y - GlowMargin, lamp.Width + 2 * GlowMargin, lamp.Height + 2 * GlowMargin);
            context.PushOpacity(Faint);
            context.DrawRoundedRectangle(face.Accent, null, glow, glow.Height / 2, glow.Height / 2);
            context.Pop();
            context.DrawRoundedRectangle(face.Accent, null, lamp, LampHeight / 2, LampHeight / 2);
        }

        private void DrawTurning(double angle)
        {
            var centre = new Point(Middle, Middle);
            context.PushTransform(new RotateTransform(angle, Middle, Middle));
            context.DrawEllipse(null, Knurl, centre, KnurlRadius, KnurlRadius);
            context.Pop();
            context.DrawEllipse(Cap, Edge, centre, CapRadius, CapRadius);
            context.DrawEllipse(Face, null, centre, FaceRadius, FaceRadius);
            context.PushTransform(new RotateTransform(angle, Middle, Middle));
            context.PushOpacity(face.Sure ? 1 : Unsure);
            var reached = face.Learning || face.Lit > 0 && face.Lit == face.Position;
            context.DrawRoundedRectangle(reached ? face.Accent : Brushes.White, null, new Rect(Middle - 3.25, 49, 6.5, 20), 3.25, 3.25);
            context.Pop();
            context.Pop();
        }

        private void DrawCentre()
        {
            var captioned = face.Caption.Length > 0;
            var size = face.Small ? 23 : face.Learning ? 22 : 32;
            Write(Text(face.Centre, size, true, Brushes.White), new Point(Middle, captioned ? Middle - 5 : Middle));
            if (captioned) Write(Text(face.Caption, 11, true, face.Accent), new Point(Middle, Middle + 19));
        }

        private FormattedText Text(string text, double size, bool strong, Brush brush)
        {
            var weight = strong ? FontWeights.SemiBold : FontWeights.Normal;
            return new FormattedText(text, FieldReader.Culture, FlowDirection.LeftToRight,
                new Typeface(font, FontStyles.Normal, weight, FontStretches.Normal), size, brush, pixels);
        }

        private void Write(FormattedText text, Point centre)
        {
            context.DrawText(text, new Point(centre.X - text.Width / 2, centre.Y - text.Height / 2));
        }

        private static Point At(double radius, double angle)
        {
            var radians = angle * Math.PI / 180;
            return new Point(Middle + radius * Math.Sin(radians), Middle - radius * Math.Cos(radians));
        }

        private static Geometry Arc(double from, double to)
        {
            var arc = new StreamGeometry();
            using (var path = arc.Open())
            {
                path.BeginFigure(At(RingRadius, from), false, false);
                path.ArcTo(At(RingRadius, to), new Size(RingRadius, RingRadius), 0, to - from > 180, SweepDirection.Clockwise, true, false);
            }
            arc.Freeze();
            return arc;
        }

        private static Pen Line(Brush brush, double thickness)
        {
            var pen = new Pen(brush, thickness) { StartLineCap = PenLineCap.Round, EndLineCap = PenLineCap.Round };
            pen.Freeze();
            return pen;
        }

        private static Pen Notched()
        {
            return Dashed(KnobLook.Solid(0xFF, 0x46, 0x4A, 0x54), KnurlThickness, KnurlRadius, KnurlNotches);
        }

        private static Pen Dashed(Brush brush, double thickness, double radius, double dashes)
        {
            var dash = Math.PI * radius / dashes / thickness;
            var pen = new Pen(brush, thickness) { DashStyle = new DashStyle(new[] { dash, dash }, 0), DashCap = PenLineCap.Flat };
            pen.Freeze();
            return pen;
        }

        private static Brush Metal(Color light, Color dark)
        {
            var brush = new LinearGradientBrush(light, dark, new Point(0.2, 0), new Point(0.8, 1));
            brush.Freeze();
            return brush;
        }

        private static Brush Shade(Point centre, byte inner, byte outer)
        {
            var brush = new RadialGradientBrush { Center = centre, GradientOrigin = centre };
            brush.GradientStops.Add(new GradientStop(Color.FromArgb(inner, 0, 0, 0), 0.85));
            brush.GradientStops.Add(new GradientStop(Color.FromArgb(outer, 0, 0, 0), 1));
            brush.Freeze();
            return brush;
        }
    }
}
