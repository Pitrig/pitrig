using System;
using System.Windows;
using System.Windows.Controls;

namespace Pitrig.SimHub
{
    internal sealed class ScenePanel : Panel
    {
        private const double Gap = 18;
        private const double Share = 0.36;

        private readonly Sketch<bool> scene;
        private readonly UIElement words;

        public ScenePanel(Sketch<bool> scene, UIElement words)
        {
            this.scene = scene;
            this.words = words;
            Children.Add(scene);
            Children.Add(words);
        }

        private double Left => scene.Width + Gap;

        protected override Size MeasureOverride(Size available)
        {
            scene.Resize(SceneArt.FullHeight * Math.Min(1, available.Width * Share / SceneArt.WidthAt(SceneArt.FullHeight)));
            scene.Measure(available);
            words.Measure(new Size(Math.Max(0, available.Width - Left), double.PositiveInfinity));
            return new Size(available.Width, Math.Max(scene.Height, words.DesiredSize.Height));
        }

        protected override Size ArrangeOverride(Size final)
        {
            scene.Arrange(new Rect(0, Math.Max(0, (final.Height - scene.Height) / 2), scene.Width, scene.Height));
            words.Arrange(new Rect(Left, 0, Math.Max(0, final.Width - Left), final.Height));
            return final;
        }
    }
}
