using System.Collections.Generic;
using System.Linq;
using System.Windows;
using System.Windows.Media;

namespace Pitrig.SimHub
{
    internal sealed class Lead
    {
        public Lead(Brush color, bool ended, params Point[] points)
        {
            Color = color;
            Ended = ended;
            Points = points;
        }

        public Brush Color { get; }

        public bool Ended { get; }

        public Point[] Points { get; }

        public bool Same(Lead other)
        {
            return ReferenceEquals(Color, other.Color) && Ended == other.Ended && Points.SequenceEqual(other.Points);
        }
    }

    internal sealed class Leads : FrameworkElement
    {
        private const double Thickness = 1.8;
        private const double EndRadius = 4;

        private List<Lead> leads = new List<Lead>();

        public Leads()
        {
            IsHitTestVisible = false;
        }

        public void Show(List<Lead> next)
        {
            if (next.Count == leads.Count && next.Zip(leads, (one, other) => one.Same(other)).All(same => same)) return;
            leads = next;
            InvalidateVisual();
        }

        protected override void OnRender(DrawingContext context)
        {
            foreach (var lead in leads)
            {
                context.DrawGeometry(null, Paint.Line(lead.Color, Thickness), Line(lead.Points));
                if (lead.Ended) context.DrawEllipse(lead.Color, null, lead.Points.Last(), EndRadius, EndRadius);
            }
        }

        private static Geometry Line(Point[] points)
        {
            var line = new StreamGeometry();
            using (var path = line.Open())
            {
                path.BeginFigure(points[0], false, false);
                path.PolyLineTo(points.Skip(1).ToArray(), true, true);
            }
            line.Freeze();
            return line;
        }
    }
}
