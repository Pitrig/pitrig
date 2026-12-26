using System;
using System.Collections.Generic;
using System.Windows;
using System.Windows.Media;

namespace Pitrig.SimHub
{
    internal sealed class Sketch<T> : FrameworkElement
    {
        private readonly Size picture;
        private readonly Action<Pencil, T> draw;
        private T shown;

        public Sketch(Size picture, double height, T first, Action<Pencil, T> draw)
        {
            this.picture = picture;
            this.draw = draw;
            shown = first;
            Resize(height);
        }

        public void Resize(double height)
        {
            Height = height;
            Width = height * picture.Width / picture.Height;
        }

        public void Show(T next)
        {
            if (EqualityComparer<T>.Default.Equals(shown, next)) return;
            shown = next;
            InvalidateVisual();
        }

        protected override void OnRender(DrawingContext context)
        {
            var scale = ActualWidth / picture.Width;
            context.PushTransform(new ScaleTransform(scale, scale));
            draw(new Pencil(this, context, scale), shown);
            context.Pop();
        }
    }
}
