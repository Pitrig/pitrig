using System.Collections.Generic;
using System.Linq;
using System.Windows;
using System.Windows.Controls;

namespace Pitrig.SimHub
{
    internal sealed class StepRow
    {
        private const double MarkSize = 28;
        private const double MarkGap = 9;
        private const double Quiet = 0.7;
        private const double Narrowest = 150;

        private readonly List<Sketch<StepFace>> marks;
        private readonly List<TextBlock> names;

        public StepRow(params string[] steps)
        {
            marks = steps.Select((step, index) => StepArt.Of(MarkSize, index + 1)).ToList();
            names = steps.Select(step => new TextBlock
            {
                Text = step,
                TextWrapping = TextWrapping.Wrap,
                VerticalAlignment = VerticalAlignment.Center
            }).ToList();
            Root = new TileGrid(Narrowest, marks.Zip(names, (mark, name) => (UIElement)PageParts.Beside(mark, MarkGap, name)).ToArray());
        }

        public FrameworkElement Root { get; }

        public void Show(IReadOnlyList<bool> done, int present)
        {
            for (var index = 0; index < marks.Count; index += 1)
            {
                var now = index == present;
                marks[index].Show(new StepFace { Number = index + 1, Done = done[index], Present = now });
                names[index].FontWeight = now ? FontWeights.SemiBold : FontWeights.Normal;
                names[index].Opacity = now ? 1 : Quiet;
            }
        }
    }
}
