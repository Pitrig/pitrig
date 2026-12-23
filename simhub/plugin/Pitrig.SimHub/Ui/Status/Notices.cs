using System;
using System.Collections.Generic;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using SimHub.Plugins.Styles;

namespace Pitrig.SimHub
{
    internal sealed class Notices : StackPanel
    {
        private readonly List<Notice> rows = new List<Notice>();

        public void Show(List<StatusLine> lines)
        {
            if (!lines.Select(line => line.Key).SequenceEqual(rows.Select(row => row.Key)))
            {
                Children.Clear();
                rows.Clear();
                foreach (var line in lines)
                {
                    var row = new Notice(line);
                    if (rows.Count > 0) row.Root.Margin = PageParts.BlockMargin;
                    rows.Add(row);
                    Children.Add(row.Root);
                }
            }
            for (var index = 0; index < lines.Count; index += 1) rows[index].Show(lines[index]);
            Visibility = lines.Count == 0 ? Visibility.Collapsed : Visibility.Visible;
        }
    }

    internal sealed class Notice
    {
        private const double IconSize = 24;

        private readonly TextBlock title = PageParts.Name(string.Empty, 14);
        private readonly TextBlock detail = PageParts.Caption(string.Empty);
        private readonly SHButtonSecondary button = new SHButtonSecondary { VerticalAlignment = VerticalAlignment.Center };
        private Action run;

        public Notice(StatusLine line)
        {
            Key = line.Key;
            button.Click += (sender, arguments) => run?.Invoke();
            var tone = PageParts.ToneBrush(line.Tone);
            var icon = Icons.Of(line.Tone == Tone.Problem ? Icons.Warning : Icons.Refresh, IconSize, tone);
            var texts = PageParts.Stack(title, detail);
            texts.Margin = new Thickness(14, 0, 0, 0);
            var text = new Grid();
            text.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
            text.ColumnDefinitions.Add(new ColumnDefinition());
            Grid.SetColumn(texts, 1);
            text.Children.Add(icon);
            text.Children.Add(texts);
            var plate = new Plate(AdaptivePanel.WideRow(text, button));
            plate.Mark(tone);
            Root = plate;
        }

        public string Key { get; }

        public FrameworkElement Root { get; }

        public void Show(StatusLine line)
        {
            run = line.Run;
            title.Text = line.Title;
            detail.Text = line.Detail ?? string.Empty;
            if (line.Action != null && !Equals(button.Content, line.Action)) button.Content = line.Action;
            button.Visibility = line.Action == null ? Visibility.Collapsed : Visibility.Visible;
        }
    }
}
