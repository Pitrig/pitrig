using System;
using System.Linq;
using System.Windows;
using System.Windows.Controls;

namespace Pitrig.SimHub
{
    internal sealed class ReportForm
    {
        private const double ChoiceWidth = 260;
        private const double LongTextHeight = 90;
        private const double LongTextMaxHeight = 220;
        private const string OtherGame = "other";

        private readonly ComboBox reason = Choice();
        private readonly ComboBox game = Choice();
        private readonly TextBox description = LongText(ReportBody.DescriptionLimit);
        private readonly TextBox steps = LongText(ReportBody.StepsLimit);
        private readonly TextBox contact = new TextBox { MaxLength = ReportBody.ContactLimit, Margin = PageParts.RowMargin };
        private readonly CheckBox plugin = Include(UiText.ReportIncludePlugin);
        private readonly CheckBox board = Include(UiText.ReportIncludeBoard);
        private readonly CheckBox car = Include(UiText.ReportIncludeCar);
        private readonly CheckBox messages = Include(UiText.ReportIncludeMessages);

        public ReportForm(string runningGame)
        {
            foreach (var code in ReportReasons.Codes) reason.Items.Add(Item(ReportReasons.Label(code), code));
            reason.SelectedIndex = reason.Items.Count - 1;
            game.Items.Add(Item(UiText.ReportNoGame, string.Empty));
            if (!string.IsNullOrEmpty(runningGame)) game.Items.Add(Item(GameLabel(runningGame), runningGame));
            game.Items.Add(Item(UiText.ReportOtherGame, OtherGame));
            game.SelectedIndex = string.IsNullOrEmpty(runningGame) ? 0 : 1;
            reason.SelectionChanged += (sender, arguments) => Changed?.Invoke();
            game.SelectionChanged += (sender, arguments) => Changed?.Invoke();
            foreach (var box in new[] { description, steps, contact }) box.TextChanged += (sender, arguments) => Changed?.Invoke();
            foreach (var box in new[] { plugin, board, car, messages })
            {
                box.Checked += (sender, arguments) => Changed?.Invoke();
                box.Unchecked += (sender, arguments) => Changed?.Invoke();
            }
            Content = PageParts.Stack(
                Field(UiText.ReportReason, null, reason),
                Field(UiText.ReportGame, null, game),
                Field(UiText.ReportDescription, UiText.ReportDescriptionHint, description),
                Field(UiText.ReportSteps, UiText.ReportStepsHint, steps),
                Field(UiText.ReportContact, UiText.ReportContactHint, contact),
                Field(UiText.ReportInclude, null, plugin, board, car, messages));
        }

        public event Action Changed;

        public UIElement Content { get; }

        public ReportRequest Request()
        {
            return new ReportRequest
            {
                Reason = Code(reason) ?? ReportReasons.Other,
                Game = Code(game) ?? string.Empty,
                Description = description.Text,
                Steps = steps.Text,
                Contact = contact.Text,
                Plugin = plugin.IsChecked == true,
                Board = board.IsChecked == true,
                Car = car.IsChecked == true,
                Messages = messages.IsChecked == true
            };
        }

        public void Lock()
        {
            foreach (var control in new Control[] { reason, game, description, steps, contact, plugin, board, car, messages })
            {
                control.IsEnabled = false;
            }
        }

        private static string Code(ComboBox box)
        {
            return (box.SelectedItem as ComboBoxItem)?.Tag as string;
        }

        private static string GameLabel(string code)
        {
            return TelemetryCatalog.GameLabels.TryGetValue(code, out var label) ? label : code;
        }

        private static ComboBox Choice()
        {
            return new ComboBox { MinWidth = ChoiceWidth, HorizontalAlignment = HorizontalAlignment.Left, Margin = PageParts.RowMargin };
        }

        private static ComboBoxItem Item(string label, string code)
        {
            return new ComboBoxItem { Content = label, Tag = code };
        }

        private static TextBox LongText(int limit)
        {
            return new TextBox
            {
                MaxLength = limit,
                AcceptsReturn = true,
                TextWrapping = TextWrapping.Wrap,
                MinHeight = LongTextHeight,
                MaxHeight = LongTextMaxHeight,
                VerticalScrollBarVisibility = ScrollBarVisibility.Auto,
                Margin = PageParts.RowMargin
            };
        }

        private static CheckBox Include(string label)
        {
            return new CheckBox { Content = label, IsChecked = true, Margin = PageParts.RowMargin };
        }

        private static UIElement Field(string title, string hint, params UIElement[] inputs)
        {
            var parts = new UIElement[] { new TextBlock { Text = title, FontWeight = FontWeights.SemiBold, TextWrapping = TextWrapping.Wrap } }
                .Concat(hint == null ? new UIElement[0] : new UIElement[] { PageParts.Caption(hint) })
                .Concat(inputs)
                .ToArray();
            var field = PageParts.Stack(parts);
            field.Margin = PageParts.BlockMargin;
            return field;
        }
    }
}
