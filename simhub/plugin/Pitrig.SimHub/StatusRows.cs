using System;
using System.Collections.Generic;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Shapes;
using SimHub.Plugins.Styles;

namespace Pitrig.SimHub
{
    internal sealed class StatusLine
    {
        public StatusLine(string key, Tone tone, string title, string detail, string action = null, Action run = null)
        {
            Key = key;
            Tone = tone;
            Title = title;
            Detail = detail;
            Action = action;
            Run = run;
        }

        public string Key { get; }

        public Tone Tone { get; }

        public string Title { get; }

        public string Detail { get; }

        public string Action { get; }

        public Action Run { get; }
    }

    internal sealed class StatusPanel
    {
        private readonly Panel host;
        private readonly List<StatusRow> rows = new List<StatusRow>();

        public StatusPanel(Panel host)
        {
            this.host = host;
        }

        public Panel Host => host;

        public void Show(List<StatusLine> lines)
        {
            if (!lines.Select(line => line.Key).SequenceEqual(rows.Select(row => row.Key)))
            {
                host.Children.Clear();
                rows.Clear();
                foreach (var line in lines)
                {
                    var row = new StatusRow(line.Key);
                    rows.Add(row);
                    host.Children.Add(row.Root);
                }
            }
            for (var index = 0; index < lines.Count; index += 1) rows[index].Update(lines[index]);
        }
    }

    internal sealed class StatusRow
    {
        private readonly Ellipse dot = PageParts.Dot();
        private readonly TextBlock title = new TextBlock { FontWeight = FontWeights.SemiBold, TextWrapping = TextWrapping.Wrap };
        private readonly TextBlock detail = PageParts.Caption(string.Empty);
        private readonly Button action = new SHButtonSecondary
        {
            HorizontalAlignment = HorizontalAlignment.Left,
            VerticalAlignment = VerticalAlignment.Center
        };
        private Action run;

        public StatusRow(string key)
        {
            Key = key;
            var line = new Grid();
            line.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
            line.ColumnDefinitions.Add(new ColumnDefinition());
            dot.Margin = new Thickness(0, 4, 10, 0);
            line.Children.Add(dot);
            var text = new StackPanel();
            text.Children.Add(title);
            text.Children.Add(detail);
            Grid.SetColumn(text, 1);
            line.Children.Add(text);
            action.Click += (sender, arguments) => run?.Invoke();
            Root = AdaptivePanel.Row(line, action);
        }

        public string Key { get; }

        public FrameworkElement Root { get; }

        public void Update(StatusLine line)
        {
            dot.Fill = PageParts.ToneBrush(line.Tone);
            if (title.Text != line.Title) title.Text = line.Title;
            var text = line.Detail ?? string.Empty;
            if (detail.Text != text) detail.Text = text;
            detail.Visibility = text.Length == 0 ? Visibility.Collapsed : Visibility.Visible;
            run = line.Run;
            if (line.Action != null && !Equals(action.Content, line.Action)) action.Content = line.Action;
            action.Visibility = line.Action == null ? Visibility.Hidden : Visibility.Visible;
            if (action.Content == null) action.Content = " ";
        }
    }
}
