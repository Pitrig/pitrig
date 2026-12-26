using System;
using System.Windows;
using System.Windows.Input;
using System.Windows.Media;

namespace Pitrig.SimHub
{
    internal sealed class HeatBand : FrameworkElement
    {
        private const double Tall = 20;
        private const double Track = 10;
        private const double Handle = 9;

        private static readonly Brush Cold = Paint.Solid(0xFF3F8FD6);
        private static readonly Brush Right = PageParts.ToneBrush(Tone.Good);
        private static readonly Brush Hot = Paint.Solid(0xFFE5483F);
        private static readonly Brush Knob = Paint.Solid(0xFFFFFFFF);
        private static readonly Pen Ring = Paint.Edge(0xFF17181B, 4);
        private static readonly Pen Halo = Paint.Edge(0xFFFFFFFF, 1.5);

        private readonly NumberLimits limits;
        private double from;
        private double to;
        private double pressedAt;
        private double grip;
        private bool upper;
        private bool dragged;

        public HeatBand(NumberLimits limits)
        {
            this.limits = limits;
            Height = Tall;
            Cursor = Cursors.Hand;
        }

        public event Action<double, double> Moved;

        public event Action Released;

        public void Show(double low, double high)
        {
            if (low == from && high == to) return;
            from = low;
            to = high;
            InvalidateVisual();
        }

        protected override void OnRender(DrawingContext context)
        {
            context.DrawRectangle(Brushes.Transparent, null, new Rect(RenderSize));
            var low = Place(from);
            var high = Math.Max(low, Place(to));
            var top = (ActualHeight - Track) / 2;
            context.PushClip(new RectangleGeometry(new Rect(0, top, ActualWidth, Track), Track / 2, Track / 2));
            context.DrawRectangle(Cold, null, new Rect(0, top, low, Track));
            context.DrawRectangle(Right, null, new Rect(low, top, high - low, Track));
            context.DrawRectangle(Hot, null, new Rect(high, top, Math.Max(0, ActualWidth - high), Track));
            context.Pop();
            DrawHandle(context, low);
            DrawHandle(context, high);
        }

        protected override void OnMouseLeftButtonDown(MouseButtonEventArgs arguments)
        {
            base.OnMouseLeftButtonDown(arguments);
            Keyboard.ClearFocus();
            pressedAt = arguments.GetPosition(this).X;
            var low = pressedAt - Place(from);
            var high = pressedAt - Place(to);
            upper = Math.Abs(high) < Math.Abs(low) || high == low && high > 0;
            grip = upper ? high : low;
            dragged = Math.Abs(grip) > Handle;
            if (dragged) grip = 0;
            CaptureMouse();
            if (dragged) Move(pressedAt);
            arguments.Handled = true;
        }

        protected override void OnMouseMove(MouseEventArgs arguments)
        {
            base.OnMouseMove(arguments);
            if (!IsMouseCaptured) return;
            var x = arguments.GetPosition(this).X;
            dragged |= Math.Abs(x - pressedAt) >= SystemParameters.MinimumHorizontalDragDistance;
            if (dragged) Move(x - grip);
        }

        protected override void OnMouseLeftButtonUp(MouseButtonEventArgs arguments)
        {
            base.OnMouseLeftButtonUp(arguments);
            if (IsMouseCaptured) ReleaseMouseCapture();
        }

        protected override void OnLostMouseCapture(MouseEventArgs arguments)
        {
            base.OnLostMouseCapture(arguments);
            Released?.Invoke();
        }

        private double Room => Math.Max(1, ActualWidth - 2 * Handle);

        private double Place(double value)
        {
            return Handle + Room * limits.Share(value);
        }

        private void Move(double x)
        {
            var value = limits.At((x - Handle) / Room);
            var low = upper ? from : Math.Min(value, to - limits.Step);
            var high = upper ? Math.Max(value, from + limits.Step) : to;
            if (!limits.Contains(low) || !limits.Contains(high) || low == from && high == to) return;
            Show(low, high);
            Moved?.Invoke(low, high);
        }

        private void DrawHandle(DrawingContext context, double x)
        {
            var centre = new Point(x, ActualHeight / 2);
            context.DrawEllipse(null, Halo, centre, Handle, Handle);
            context.DrawEllipse(Knob, Ring, centre, Handle - 2.5, Handle - 2.5);
        }
    }
}
