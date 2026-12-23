using System.Windows;
using System.Windows.Controls;

namespace Pitrig.SimHub
{
    internal sealed class GameBlock : StackPanel
    {
        private const double PictureHeight = 164;
        private const double ScreenCentre = 66.0 / 160;
        private const double RightEdge = 216.0 / 220;

        private readonly Sketch<bool> monitor = MonitorArt.Of(PictureHeight);
        private readonly TextBlock title = PageParts.Name(string.Empty, 16);
        private readonly StateLine state = new StateLine { HorizontalAlignment = HorizontalAlignment.Center };

        public GameBlock()
        {
            title.TextAlignment = TextAlignment.Center;
            title.Margin = PageParts.RowMargin;
            Children.Add(monitor);
            Children.Add(title);
            Children.Add(state);
        }

        public double Axis => monitor.Height * ScreenCentre;

        public double PictureRight => (DesiredSize.Width + monitor.Width) / 2 - monitor.Width * (1 - RightEdge);

        public void Resize(double scale)
        {
            monitor.Resize(PictureHeight * scale);
            InvalidateMeasure();
        }

        public void Show(StatusView view)
        {
            monitor.Show(view.Playing);
            title.Text = view.Game;
            state.Show(view.Playing ? Tone.Good : Tone.Idle, view.Playing ? UiText.StatusGameRuns : UiText.StatusWaits);
        }
    }
}
