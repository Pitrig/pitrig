using System;
using System.Windows;
using System.Windows.Documents;
using System.Windows.Media;
using System.Windows.Media.Animation;

namespace Pitrig.SimHub
{
    internal sealed class KnobDial : FrameworkElement
    {
        private const double Turn = 360;
        private const double ScreenPixels = 1;

        private static readonly Duration Swing = new Duration(TimeSpan.FromMilliseconds(140));
        private static readonly DependencyProperty PointerProperty = Moving("Pointer");
        private static readonly DependencyProperty LevelProperty = Moving("Level");

        private KnobFace face;
        private double pointer = KnobArt.FirstAngle;
        private double level = KnobArt.FirstAngle;

        public KnobDial(double size)
        {
            Width = size;
            Height = size;
        }

        public void Show(KnobFace next)
        {
            if (next.Same(face)) return;
            var from = face;
            face = next;
            var angle = KnobArt.AngleOf(next.Position, next.Places);
            pointer += Math.IEEERemainder(angle - pointer, Turn);
            level = KnobArt.AngleOf(next.Lit, next.Places);
            Move(PointerProperty, pointer, from != null);
            Move(LevelProperty, level, from != null && from.Lit > 0);
            InvalidateVisual();
        }

        protected override void OnRender(DrawingContext context)
        {
            context.DrawRectangle(Brushes.Transparent, null, new Rect(RenderSize));
            if (face == null) return;
            var scale = ActualWidth / KnobArt.Side;
            var pixels = VisualTreeHelper.GetDpi(this).PixelsPerDip * Math.Max(ScreenPixels, scale);
            context.PushTransform(new ScaleTransform(scale, scale));
            var ink = (Brush)TextElement.GetForeground(this).GetCurrentValueAsFrozen();
            new KnobArt(context, face, ink, TextElement.GetFontFamily(this), pixels)
                .Draw((double)GetValue(PointerProperty), (double)GetValue(LevelProperty));
            context.Pop();
        }

        private void Move(DependencyProperty property, double to, bool smooth)
        {
            var animation = new DoubleAnimation(to, smooth ? Swing : new Duration(TimeSpan.Zero))
            {
                EasingFunction = new QuadraticEase { EasingMode = EasingMode.EaseOut }
            };
            BeginAnimation(property, animation);
        }

        private static DependencyProperty Moving(string name)
        {
            return DependencyProperty.Register(name, typeof(double), typeof(KnobDial),
                new FrameworkPropertyMetadata(KnobArt.FirstAngle, FrameworkPropertyMetadataOptions.AffectsRender));
        }
    }
}
