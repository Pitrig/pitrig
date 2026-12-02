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

        public NumberField(NumberLimits limits, double value, Action changed)
        {
            this.limits = limits;
            this.changed = changed;
            Box.Width = BoxWidth;
            Box.TextAlignment = TextAlignment.Right;
            Box.VerticalAlignment = VerticalAlignment.Center;
            Box.LostKeyboardFocus += (sender, arguments) => Commit();
            Box.PreviewKeyDown += (sender, arguments) => HandleKey(arguments);
            Show(value);
        }

        public TextBox Box { get; } = new TextBox();

        public double Value { get; private set; }

        public void Show(double value)
        {
            Value = value;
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
            Apply(Value + by);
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
                Show(Value);
            }
        }

        private void Apply(double number)
        {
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

        public string Format { get; }

        public double Fit(double number)
        {
            return Math.Max(minimum, Math.Min(maximum, Math.Round(number, decimals)));
        }
    }
}
