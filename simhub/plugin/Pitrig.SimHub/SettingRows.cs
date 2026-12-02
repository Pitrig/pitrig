using System;
using System.Globalization;
using System.Windows;
using System.Windows.Controls;
using SimHub.Plugins.Styles;

namespace Pitrig.SimHub
{
    internal sealed class SettingRows
    {
        private static readonly Thickness PartMargin = new Thickness(6, 0, 0, 0);

        private readonly PitrigPlugin plugin;
        private readonly Action<Action<PluginSettings>> change;

        public SettingRows(PitrigPlugin plugin, Action<Action<PluginSettings>> change)
        {
            this.plugin = plugin;
            this.change = change;
        }

        public static FrameworkElement Label(string title, params UIElement[] details)
        {
            var label = PageParts.Stack(new TextBlock
            {
                Text = title,
                FontWeight = FontWeights.SemiBold,
                TextWrapping = TextWrapping.Wrap
            });
            label.VerticalAlignment = VerticalAlignment.Center;
            foreach (var detail in details) label.Children.Add(detail);
            return label;
        }

        public UIElement Number(string title, string hint, NumberLimits limits, double initial,
            Func<PluginSettings, double> read, Action<PluginSettings, double> write)
        {
            NumberField field = null;
            Button restore = null;
            void Update()
            {
                change(settings => write(settings, field.Value));
                Offer(restore, field.Value != initial);
            }
            field = new NumberField(limits, read(plugin.Settings), Update);
            restore = Restore(initial.ToString(limits.Format, CultureInfo.InvariantCulture), () =>
            {
                field.Show(initial);
                Update();
            });
            Offer(restore, field.Value != initial);
            return AdaptivePanel.Row(Label(title, PageParts.Caption(hint)), PageParts.Stack(Line(field.Box, restore), field.Limit));
        }

        public UIElement Window(string title, NumberLimits limits, double initialFrom, double initialTo,
            Func<PluginSettings, double> readFrom, Func<PluginSettings, double> readTo,
            Action<PluginSettings, double, double> write)
        {
            NumberField from = null;
            NumberField to = null;
            Button restore = null;
            var problem = PageParts.Text(UiText.SettingsWindowProblem);
            problem.Foreground = PageParts.ProblemBrush;
            var limit = PageParts.Caption(limits.Describe());
            void Update()
            {
                var ordered = from.Value < to.Value;
                problem.Visibility = ordered ? Visibility.Hidden : Visibility.Visible;
                NumberField.Flag(limit, from.Invalid || to.Invalid);
                Offer(restore, from.Value != initialFrom || to.Value != initialTo);
                if (!ordered) return;
                if (from.Value == readFrom(plugin.Settings) && to.Value == readTo(plugin.Settings)) return;
                change(settings => write(settings, from.Value, to.Value));
            }
            from = new NumberField(limits, readFrom(plugin.Settings), Update, limit);
            to = new NumberField(limits, readTo(plugin.Settings), Update, limit);
            from.ValidityChanged += Update;
            to.ValidityChanged += Update;
            restore = Restore(initialFrom.ToString(limits.Format, CultureInfo.InvariantCulture) + "–" +
                              initialTo.ToString(limits.Format, CultureInfo.InvariantCulture), () =>
            {
                from.Show(initialFrom);
                to.Show(initialTo);
                Update();
            });
            Update();
            return AdaptivePanel.Row(Label(title, problem),
                PageParts.Stack(Line(from.Box, Word("–"), to.Box, Word("°C"), restore), limit));
        }

        private static TextBlock Word(string text)
        {
            return new TextBlock { Text = text, VerticalAlignment = VerticalAlignment.Center };
        }

        private static StackPanel Line(params FrameworkElement[] parts)
        {
            var line = new StackPanel { Orientation = Orientation.Horizontal };
            for (var index = 0; index < parts.Length; index++)
            {
                if (index > 0) parts[index].Margin = PartMargin;
                line.Children.Add(parts[index]);
            }
            return line;
        }

        private static Button Restore(string value, Action restore)
        {
            var button = new SHButtonSecondary
            {
                Content = "↺",
                ToolTip = UiText.SettingsRestore(value),
                VerticalAlignment = VerticalAlignment.Center
            };
            button.Click += (sender, arguments) => restore();
            return button;
        }

        private static void Offer(UIElement button, bool offered)
        {
            button.Visibility = offered ? Visibility.Visible : Visibility.Hidden;
        }
    }
}
