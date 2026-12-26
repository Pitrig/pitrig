using System;
using System.Windows;
using System.Windows.Media;

namespace Pitrig.SimHub
{
    internal sealed class Hero : FrameworkElement
    {
        private const double Corner = 10;
        private const double KerbWidth = 112;
        private const double RoadWidth = 98;
        private const double ShadeFrom = 0.3;
        private const double ShadeWidth = 560;
        private const double Hidden = 360;

        private static readonly Size Picture = new Size(1232, 296);
        private static readonly Geometry Way = Geometry.Parse("M200 430C540 430 510 96 720 96S900 250 1050 210S1190 60 1300 60");
        private static readonly Brush Paper = Paint.Solid(0xFF1A1720);
        private static readonly Brush Shade = Shading();
        private static readonly Pen Kerb = Paint.Edge(0xFFE9E9EE, KerbWidth);
        private static readonly Pen KerbStripes = Paint.Dashes(Paint.Solid(0xFFC9403C), KerbWidth, 22, 22);
        private static readonly Pen Road = Paint.Edge(0xFF101115, RoadWidth);
        private static readonly Pen Centre = Paint.Dashes(Paint.Solid(0x8CF2F3F5), 2.5, 22, 20);

        protected override void OnRender(DrawingContext context)
        {
            var area = new Rect(RenderSize);
            var scale = Math.Max(area.Width / Picture.Width, area.Height / Picture.Height);
            context.PushClip(new RectangleGeometry(area, Corner, Corner));
            context.DrawRectangle(Paper, null, area);
            var pencil = new Pencil(this, context, scale);
            pencil.Placed(Math.Max(area.Width - Picture.Width * scale, -Hidden * scale), (area.Height - Picture.Height * scale) / 2, scale, () =>
            {
                pencil.Shape(Way, null, Kerb);
                pencil.Shape(Way, null, KerbStripes);
                pencil.Shape(Way, null, Road);
                pencil.Shape(Way, null, Centre);
                DrawCar(pencil);
            });
            context.DrawRectangle(Shade, null, new Rect(0, 0, Math.Min(ShadeWidth, area.Width), area.Height));
            context.Pop();
        }

        private static void DrawCar(Pencil pencil)
        {
            pencil.Context.PushTransform(new TranslateTransform(902, 158));
            pencil.Context.PushTransform(new RotateTransform(131));
            pencil.Placed(-68, -81.6, 0.34, () => CarArt.Draw(pencil, false));
            pencil.Context.Pop();
            pencil.Context.Pop();
        }

        private static Brush Shading()
        {
            var brush = new LinearGradientBrush { StartPoint = new Point(0, 0), EndPoint = new Point(1, 0) };
            brush.GradientStops.Add(new GradientStop(Paint.ColorOf(0xE61A1720), ShadeFrom));
            brush.GradientStops.Add(new GradientStop(Paint.ColorOf(0x001A1720), 1));
            brush.Freeze();
            return brush;
        }
    }
}
