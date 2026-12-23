using System;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Shapes;
using SimHub.Plugins.Styles;

namespace Pitrig.SimHub
{
    internal sealed class StatusHead
    {
        private const double TitleSize = 22;
        private const double DotSize = 13;
        private const double DotGap = 11;
        private const double SwitchWidth = 400;

        private readonly Ellipse dot = new Ellipse { Width = DotSize, Height = DotSize, VerticalAlignment = VerticalAlignment.Top };
        private readonly TextBlock title = PageParts.Name(string.Empty, TitleSize);
        private readonly TextBlock detail = PageParts.Caption(string.Empty);

        public StatusHead(bool on, Action<bool> turn)
        {
            dot.Margin = new Thickness(0, 9, DotGap, 0);
            var lead = new Grid { VerticalAlignment = VerticalAlignment.Center };
            lead.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
            lead.ColumnDefinitions.Add(new ColumnDefinition());
            var texts = PageParts.Stack(title, detail);
            Grid.SetColumn(texts, 1);
            lead.Children.Add(dot);
            lead.Children.Add(texts);
            Root = AdaptivePanel.WideRow(lead, Switch(on, turn));
        }

        public FrameworkElement Root { get; }

        public void Show(StatusLine line)
        {
            dot.Fill = PageParts.ToneBrush(line.Tone);
            title.Text = line.Title;
            detail.Text = line.Detail ?? string.Empty;
            detail.Visibility = line.Detail == null ? Visibility.Collapsed : Visibility.Visible;
        }

        private static UIElement Switch(bool on, Action<bool> turn)
        {
            var toggle = new SHToggleCheckbox { IsChecked = on, VerticalAlignment = VerticalAlignment.Center };
            toggle.Click += (sender, arguments) => turn(toggle.IsChecked == true);
            var name = PageParts.Name(UiText.StatusSendTelemetry, 14);
            var hint = PageParts.Caption(UiText.StatusSwitchOffHint);
            name.TextAlignment = TextAlignment.Right;
            hint.TextAlignment = TextAlignment.Right;
            var texts = PageParts.Stack(name, hint);
            texts.MaxWidth = SwitchWidth;
            texts.Margin = new Thickness(0, 0, 16, 0);
            texts.VerticalAlignment = VerticalAlignment.Center;
            var row = new StackPanel { Orientation = Orientation.Horizontal };
            row.Children.Add(texts);
            row.Children.Add(toggle);
            return row;
        }
    }
}
