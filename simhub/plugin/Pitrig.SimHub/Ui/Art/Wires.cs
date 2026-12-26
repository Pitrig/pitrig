using System;
using System.Collections.Generic;
using System.Linq;
using System.Windows;
using System.Windows.Media;
using System.Windows.Media.Animation;

namespace Pitrig.SimHub
{
    internal struct Wire
    {
        public Point From;
        public Point To;
        public Tone Tone;
        public bool Moving;
        public bool Broken;
        public bool Loose;
    }

    internal sealed class Wires : FrameworkElement
    {
        private const double BaseWidth = 9;
        private const double BeadSize = 4;
        private const double BeadPitch = 16;
        private const double BeadsPerSecond = 2.5;
        private const int Frames = 30;
        private const double ThinWidth = 3;
        private const double ThinPitch = 10;
        private const double CrossRadius = 16;
        private const double CrossReach = 5.5;
        private const double Soft = 0.22;
        private const double FirstBend = 0.49;
        private const double SecondBend = 0.4;

        private static readonly Brush CrossPaper = Paint.Solid(0xFF2B1B1C);

        private readonly DashStyle beads = new DashStyle(new[] { 0, BeadPitch / BeadSize }, 0);
        private List<Wire> wires = new List<Wire>();
        private bool running;

        public Wires()
        {
            IsHitTestVisible = false;
            IsVisibleChanged += (sender, arguments) => Refresh();
        }

        public void Show(List<Wire> next)
        {
            if (next.SequenceEqual(wires)) return;
            wires = next;
            InvalidateVisual();
            Refresh();
        }

        public void Refresh()
        {
            var run = IsVisible && wires.Any(wire => wire.Moving) && SystemParameters.ClientAreaAnimation &&
                      Window.GetWindow(this)?.IsActive == true;
            if (run == running) return;
            running = run;
            beads.BeginAnimation(DashStyle.OffsetProperty, run ? Flow() : null);
        }

        protected override void OnRender(DrawingContext context)
        {
            foreach (var wire in wires) Draw(context, wire);
        }

        private void Draw(DrawingContext context, Wire wire)
        {
            var color = PageParts.ToneBrush(wire.Tone);
            var path = Curve(wire);
            if (wire.Broken || wire.Loose && !wire.Moving)
            {
                context.DrawGeometry(null, Dotted(color, ThinWidth, new DashStyle(new[] { 0, ThinPitch / ThinWidth }, 0)), path);
                if (wire.Broken) DrawCross(context, Middle(wire), color);
                return;
            }
            context.PushOpacity(Soft);
            context.DrawGeometry(null, Paint.Line(color, BaseWidth), path);
            context.Pop();
            if (wire.Moving) context.DrawGeometry(null, Dotted(color, BeadSize, beads), path);
        }

        private static void DrawCross(DrawingContext context, Point centre, Brush color)
        {
            context.DrawEllipse(CrossPaper, Paint.Edge(color, 2.5), centre, CrossRadius, CrossRadius);
            var pen = Paint.Line(color, 3);
            context.DrawLine(pen, new Point(centre.X - CrossReach, centre.Y - CrossReach), new Point(centre.X + CrossReach, centre.Y + CrossReach));
            context.DrawLine(pen, new Point(centre.X + CrossReach, centre.Y - CrossReach), new Point(centre.X - CrossReach, centre.Y + CrossReach));
        }

        private static Pen Dotted(Brush brush, double thickness, DashStyle dots)
        {
            return new Pen(brush, thickness) { DashStyle = dots, DashCap = PenLineCap.Round };
        }

        private static Geometry Curve(Wire wire)
        {
            var curve = new StreamGeometry();
            using (var path = curve.Open())
            {
                path.BeginFigure(wire.From, false, false);
                path.BezierTo(FirstControl(wire), SecondControl(wire), wire.To, true, false);
            }
            curve.Freeze();
            return curve;
        }

        private static Point FirstControl(Wire wire)
        {
            return new Point(wire.From.X + FirstBend * (wire.To.X - wire.From.X), wire.From.Y);
        }

        private static Point SecondControl(Wire wire)
        {
            return new Point(wire.From.X + SecondBend * (wire.To.X - wire.From.X), wire.To.Y);
        }

        private static Point Middle(Wire wire)
        {
            var first = FirstControl(wire);
            var second = SecondControl(wire);
            return new Point((wire.From.X + 3 * first.X + 3 * second.X + wire.To.X) / 8,
                (wire.From.Y + 3 * first.Y + 3 * second.Y + wire.To.Y) / 8);
        }

        private static AnimationTimeline Flow()
        {
            var flow = new DoubleAnimation(0, -BeadPitch / BeadSize, new Duration(TimeSpan.FromSeconds(1 / BeadsPerSecond)))
            {
                RepeatBehavior = RepeatBehavior.Forever
            };
            Timeline.SetDesiredFrameRate(flow, Frames);
            return flow;
        }
    }
}
