using System;
using System.Globalization;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;

namespace Pitrig.SimHub
{
    internal sealed class NumberField
    {
        private const double BoxWidth = 64;

        private readonly NumberLimits limits;
        private readonly Action changed;

        public NumberField(NumberLimits limits, double value, Action changed, TextBlock limit = null)
        {
            this.limits = limits;
            this.changed = changed;
            Limit = limit ?? PageParts.Caption(limits.Describe());
            Box.Width = BoxWidth;
            Box.TextAlignment = TextAlignment.Right;
            Box.VerticalAlignment = VerticalAlignment.Center;
            Box.LostKeyboardFocus += (sender, arguments) => Commit();
            Box.PreviewKeyDown += (sender, arguments) => HandleKey(arguments);
            Show(value);
        }

        public TextBox Box { get; } = new TextBox();

        public TextBlock Limit { get; }

        public double Value { get; private set; }

        public bool Invalid { get; private set; }

        public event Action ValidityChanged;

        public static void Flag(TextBlock limit, bool invalid)
        {
            if (invalid) limit.Foreground = PageParts.ProblemBrush;
            else limit.ClearValue(TextBlock.ForegroundProperty);
        }

        public void Show(double value)
        {
            Value = value;
            Mark(false);
            Box.Text = value.ToString(limits.Format, CultureInfo.InvariantCulture);
        }

        private void HandleKey(KeyEventArgs arguments)
        {
            switch (arguments.Key)
            {
                case Key.Enter:
                    Commit();
                    break;
                case Key.Up:
                    Step(limits.Step);
                    break;
                case Key.Down:
                    Step(-limits.Step);
                    break;
                default:
                    return;
            }
            arguments.Handled = true;
        }

        private void Step(double by)
        {
            Commit();
            if (Invalid) return;
            Apply(limits.Fit(Value + by));
        }

        private void Commit()
        {
            if (double.TryParse(Box.Text.Trim().Replace(',', '.'), NumberStyles.AllowLeadingSign | NumberStyles.AllowDecimalPoint,
                    CultureInfo.InvariantCulture, out var number))
            {
                Apply(number);
            }
            else
            {
                Mark(true);
            }
        }

        private void Mark(bool invalid)
        {
            if (Invalid == invalid) return;
            Invalid = invalid;
            Flag(Limit, invalid);
            ValidityChanged?.Invoke();
        }

        private void Apply(double number)
        {
            if (!limits.Contains(number))
            {
                Mark(true);
                return;
            }
            var next = limits.Fit(number);
            var differs = next != Value;
            Show(next);
            if (differs) changed();
        }
    }

    internal sealed class NumberLimits
    {
        private readonly double minimum;
        private readonly double maximum;
        private readonly int decimals;

        public NumberLimits(double minimum, double maximum, double step, int decimals = 0)
        {
            this.minimum = minimum;
            this.maximum = maximum;
            this.decimals = decimals;
            Step = step;
            Format = decimals == 0 ? "0" : "0." + new string('0', decimals);
        }

        public double Step { get; }

        public bool Contains(double number)
        {
            return Math.Round(number, decimals) >= minimum && Math.Round(number, decimals) <= maximum;
        }

        public string Describe()
        {
            return UiText.SettingsLimits(
                minimum: minimum.ToString(Format, CultureInfo.InvariantCulture),
                maximum: maximum.ToString(Format, CultureInfo.InvariantCulture));
        }

        public string Format { get; }

        public double Fit(double number)
        {
            return Math.Max(minimum, Math.Min(maximum, Math.Round(number, decimals)));
        }
    }
}
