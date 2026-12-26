using System;
using System.Windows;
using System.Windows.Controls;

namespace Pitrig.SimHub
{
    internal sealed class NumberSetting
    {
        public string Title { get; set; }

        public string Hint { get; set; }

        public NumberLimits Limits { get; set; }

        public double Initial { get; set; }

        public Func<PluginSettings, double> Read { get; set; }

        public Action<PluginSettings, double> Write { get; set; }
    }

    internal sealed class NumberRow
    {
        private const double PartGap = 6;
        private const double SignSize = 18;
        private const double UndoSize = 18;
        private const double NarrowestTitle = 110;

        public NumberRow(PitrigPlugin plugin, Action<Action<PluginSettings>> change, NumberSetting setting)
        {
            var limits = setting.Limits;
            var hint = PageParts.Caption(setting.Hint);
            var problem = Problem();
            NumberField field = null;
            Button restore = null;
            void Update()
            {
                hint.Visibility = field.Invalid ? Visibility.Collapsed : Visibility.Visible;
                problem.Visibility = field.Invalid ? Visibility.Visible : Visibility.Collapsed;
                Offer(restore, field.Invalid || field.Value != setting.Initial);
                if (field.Value != setting.Read(plugin.Settings)) change(settings => setting.Write(settings, field.Value));
            }
            field = new NumberField(limits, setting.Read(plugin.Settings), Update);
            field.ValidityChanged += Update;
            restore = Restore(limits.Text(setting.Initial), () =>
            {
                field.Show(setting.Initial);
                Update();
            });
            problem.Text = limits.Describe();
            Update();
            Root = PageParts.Stack(
                AdaptivePanel.WideRow(PageParts.Label(setting.Title),
                    Line(restore, Sign("−", () => field.Step(-1)), field.Box, Sign("+", () => field.Step(1))), NarrowestTitle),
                hint, problem);
            Root.Margin = new Thickness(0, 8, 0, 0);
        }

        public FrameworkElement Root { get; }

        public static TextBlock Problem()
        {
            var problem = PageParts.Caption(string.Empty);
            problem.Foreground = PageParts.ProblemBrush;
            problem.Opacity = 1;
            return problem;
        }

        public static StackPanel Line(params FrameworkElement[] parts)
        {
            var line = new StackPanel { Orientation = Orientation.Horizontal, VerticalAlignment = VerticalAlignment.Center };
            foreach (var part in parts)
            {
                if (line.Children.Count > 0) part.Margin = new Thickness(PartGap, 0, 0, 0);
                line.Children.Add(part);
            }
            return line;
        }

        public static Button Restore(string value, Action restore)
        {
            var button = Tile.Square(Icons.Of(Icons.Undo, UndoSize), NumberField.BoxHeight, restore);
            button.ToolTip = UiText.SettingsRestore(value);
            return button;
        }

        public static void Offer(UIElement button, bool offered)
        {
            button.Visibility = offered ? Visibility.Visible : Visibility.Hidden;
        }

        private static Button Sign(string sign, Action press)
        {
            return Tile.Square(new TextBlock { Text = sign, FontSize = SignSize }, NumberField.BoxHeight, press);
        }
    }
}
