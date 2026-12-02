using System;
using System.Collections.Generic;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Shapes;

namespace Pitrig.SimHub
{
    internal sealed class ButtonsTab
    {
        private const double TestSize = 20;
        private const double LabelGap = 16;
        private const double MutedOpacity = 0.55;

        private readonly InputState inputs;
        private readonly Func<List<BoardStatus>> boards;
        private readonly TextBlock test = new TextBlock { FontSize = TestSize, FontWeight = FontWeights.SemiBold, TextWrapping = TextWrapping.Wrap };
        private readonly StackPanel yours = new StackPanel();
        private readonly TextBlock position = new TextBlock { TextWrapping = TextWrapping.Wrap };
        private readonly TextBlock turns = new TextBlock { TextWrapping = TextWrapping.Wrap };
        private readonly FrameworkElement rotary;
        private readonly List<KeyValuePair<PortRows, List<Ellipse>>> lamps = new List<KeyValuePair<PortRows, List<Ellipse>>>();
        private string signature;

        public ButtonsTab(InputState inputs, Func<List<BoardStatus>> boards)
        {
            this.inputs = inputs;
            this.boards = boards;
            test.Margin = PageParts.RowMargin;
            turns.Margin = PageParts.RowMargin;
            position.Margin = PageParts.RowMargin;
            rotary = PageParts.Section(UiText.ButtonsRotary, position, turns);
            var experts = PageParts.Section(UiText.ButtonsExperts, PageParts.Caption(UiText.ButtonsExpertsText));
            Content = AdaptivePanel.Columns(
                PageParts.Stack(PageParts.Section(UiText.ButtonsTest, test), PageParts.Section(UiText.ButtonsYours, yours)),
                PageParts.Stack(rotary, experts));
        }

        public UIElement Content { get; }

        public void Show()
        {
            var snapshot = inputs.Snapshot();
            ShowTest(snapshot);
            ShowRotary(snapshot);
            var ports = ButtonRows.Build(snapshot);
            var names = ports.Count > 1 ? Captions() : new Dictionary<string, string>();
            Func<string, string> caption = port => names.TryGetValue(port, out var text) ? text : port;
            var next = ButtonRows.Signature(ports, caption);
            if (next != signature)
            {
                signature = next;
                Rebuild(ports, caption);
            }
            foreach (var pair in lamps) Update(pair.Key, pair.Value, ports);
        }

        private void ShowTest(InputSnapshot snapshot)
        {
            var line = ButtonTest.Of(snapshot);
            test.Text = line.Text;
            if (line.Tone.HasValue) test.Foreground = PageParts.ToneBrush(line.Tone.Value);
            else test.ClearValue(TextBlock.ForegroundProperty);
        }

        private void ShowRotary(InputSnapshot snapshot)
        {
            var block = snapshot.Ports.Select(port => port.Mapping.Turns).FirstOrDefault(text => !string.IsNullOrEmpty(text));
            var present = snapshot.Position > 0 || snapshot.Ports.Any(port => port.Mapping.Positions.Count > 0);
            rotary.Visibility = present ? Visibility.Visible : Visibility.Collapsed;
            position.Text = snapshot.Position > 0 ? UiText.ButtonsPosition(snapshot.Position) : UiText.ButtonsNoPosition;
            turns.Text = block == null ? string.Empty : UiText.ButtonsTurns(block);
            turns.Visibility = block == null ? Visibility.Collapsed : Visibility.Visible;
        }

        private Dictionary<string, string> Captions()
        {
            var result = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            foreach (var board in boards())
            {
                if (!string.IsNullOrEmpty(board.Board)) result[board.Port] = board.Board + " · " + board.Port;
            }
            return result;
        }

        private void Rebuild(List<PortRows> ports, Func<string, string> caption)
        {
            yours.Children.Clear();
            lamps.Clear();
            if (ports.Count == 0) yours.Children.Add(PageParts.Text(UiText.ButtonsNone));
            foreach (var port in ports)
            {
                if (ports.Count > 1) yours.Children.Add(PageParts.Caption(caption(port.Port)));
                var list = new List<Ellipse>();
                foreach (var row in port.Rows) yours.Children.Add(Row(row, list));
                lamps.Add(new KeyValuePair<PortRows, List<Ellipse>>(port, list));
            }
            yours.Children.Add(Spaced(PageParts.ConfiguratorButton(UiText.ButtonsChange)));
        }

        private static void Update(PortRows built, List<Ellipse> dots, List<PortRows> current)
        {
            var port = current.FirstOrDefault(item => item.Port == built.Port);
            for (var index = 0; index < dots.Count; index += 1)
            {
                var lit = port != null && ((port.Held | port.Recent) & built.Rows[index].Bit) != 0;
                dots[index].Fill = PageParts.ToneBrush(lit ? Tone.Good : Tone.Idle);
            }
        }

        private static FrameworkElement Spaced(FrameworkElement element)
        {
            element.Margin = PageParts.BlockMargin;
            return element;
        }

        private static FrameworkElement Row(ButtonRow row, List<Ellipse> dots)
        {
            var line = new Grid { Margin = PageParts.RowMargin };
            line.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
            line.ColumnDefinitions.Add(new ColumnDefinition());
            line.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
            var dot = PageParts.Dot();
            dot.Margin = new Thickness(0, 4, 10, 0);
            dot.Fill = PageParts.ToneBrush(Tone.Idle);
            dots.Add(dot);
            var action = new TextBlock { Text = row.Text, TextWrapping = TextWrapping.Wrap, Opacity = row.Muted ? MutedOpacity : 1 };
            var label = new TextBlock
            {
                Text = row.Label,
                TextWrapping = TextWrapping.Wrap,
                Margin = new Thickness(LabelGap, 0, 0, 0),
                MaxWidth = 220,
                Opacity = 0.7
            };
            Grid.SetColumn(action, 1);
            Grid.SetColumn(label, 2);
            line.Children.Add(dot);
            line.Children.Add(action);
            line.Children.Add(label);
            return line;
        }
    }
}
