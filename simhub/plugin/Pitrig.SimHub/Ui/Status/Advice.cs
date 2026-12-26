using System;
using System.Windows;
using System.Windows.Controls;
using SimHub.Plugins.Styles;

namespace Pitrig.SimHub
{
    internal sealed class Advice : StackPanel
    {
        private readonly StateLine state = new StateLine();
        private readonly TextBlock detail = PageParts.Caption(string.Empty);
        private readonly SHButtonSecondary button = new SHButtonSecondary
        {
            HorizontalAlignment = HorizontalAlignment.Left,
            Margin = PageParts.RowMargin
        };
        private Action run;

        public Advice()
        {
            button.Click += (sender, arguments) => run?.Invoke();
            Children.Add(state);
            Children.Add(detail);
            Children.Add(button);
        }

        public void Show(StatusLine line)
        {
            Visibility = line == null ? Visibility.Collapsed : Visibility.Visible;
            if (line == null) return;
            run = line.Run;
            state.Show(line.Tone, line.Title);
            detail.Text = line.Detail ?? string.Empty;
            detail.Visibility = line.Detail == null ? Visibility.Collapsed : Visibility.Visible;
            if (line.Action != null && !Equals(button.Content, line.Action)) button.Content = line.Action;
            button.Visibility = line.Action == null ? Visibility.Collapsed : Visibility.Visible;
        }
    }
}
