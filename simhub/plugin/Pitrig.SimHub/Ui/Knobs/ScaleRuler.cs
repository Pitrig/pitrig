using System;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;

namespace Pitrig.SimHub
{
    internal struct RulerFace
    {
        public int Places;
        public Brush Accent;
    }

    internal sealed class ScaleRuler
    {
        private const string Lower = "‹";
        private const string Higher = "›";
        private const double ArrowSize = 20;
        private const double ValueSize = 15;
        private const double RulerWidth = 286;
        private const double RulerHeight = 22;
        private const double Mark = 3;
        private const double Muted = 0.6;

        private readonly Sketch<RulerFace> ruler = new Sketch<RulerFace>(new Size(RulerWidth, RulerHeight), RulerHeight, default(RulerFace), Draw);
        private readonly TextBlock first = PageParts.Name(string.Empty, ValueSize);
        private readonly TextBlock last = PageParts.Name(string.Empty, ValueSize);

        public ScaleRuler(Action<int> shift)
        {
            var ends = new Grid { Width = RulerWidth };
            ends.Children.Add(End(first, UiText.KnobsFirst, TextAlignment.Left));
            ends.Children.Add(End(last, UiText.KnobsLast, TextAlignment.Right));
            var middle = PageParts.Stack(ruler, ends);
            middle.Margin = new Thickness(12, 0, 12, 0);
            Root = KnobEditor.Line(Arrow(Lower, () => shift(-1)), middle, Arrow(Higher, () => shift(1)));
        }

        public FrameworkElement Root { get; }

        public void Show(KnobView view)
        {
            var look = KnobLook.Of(view.Setting);
            ruler.Show(new RulerFace { Places = view.Positions, Accent = look.Accent });
            first.Text = look.Code + " " + KnobLook.Text(view.Setting, view.ValueAt(1));
            last.Text = look.Code + " " + KnobLook.Text(view.Setting, view.ValueAt(view.Positions));
        }

        private static void Draw(Pencil pencil, RulerFace face)
        {
            var step = (RulerWidth - Mark) / Math.Max(1, face.Places - 1);
            for (var place = 0; place < face.Places; place += 1)
            {
                var left = step * place;
                if (place == 0 || place == face.Places - 1) pencil.Box(left, 2, Mark, 18, Mark / 2, face.Accent);
                else pencil.Faded(Muted, () => pencil.Box(left, 7, Mark, 8, Mark / 2, pencil.Ink));
            }
        }

        private static StackPanel End(TextBlock value, string caption, TextAlignment side)
        {
            var words = PageParts.Caption(caption);
            words.TextAlignment = side;
            value.TextAlignment = side;
            return PageParts.Stack(value, words);
        }

        private static Tile Arrow(string sign, Action press)
        {
            var text = new TextBlock { Text = sign, FontSize = ArrowSize, FontWeight = FontWeights.SemiBold };
            return new Tile(text, press) { Padding = new Thickness(14, 2, 14, 6), VerticalAlignment = VerticalAlignment.Center };
        }
    }
}
