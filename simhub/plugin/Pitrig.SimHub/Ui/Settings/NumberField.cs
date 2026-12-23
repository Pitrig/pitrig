using System;
using System.Globalization;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;

namespace Pitrig.SimHub
{
    internal sealed class NumberField
    {
        public const double BoxHeight = 32;

        private const double BoxWidth = 56;

        private readonly NumberLimits limits;
        private readonly Action changed;

        public NumberField(NumberLimits limits, double value, Action changed)
        {
            this.limits = limits;
            this.changed = changed;
            Box = Entry(BoxWidth);
            Box.ToolTip = limits.Describe();
            Box.LostKeyboardFocus += (sender, arguments) => Commit();
            Box.PreviewKeyDown += (sender, arguments) => HandleKey(arguments);
            Show(value);
        }

        public TextBox Box { get; }

        public double Value { get; private set; }

        public bool Invalid { get; private set; }

        public event Action ValidityChanged;

        public static TextBox Entry(double width)
        {
            return new TextBox
            {
                Width = width,
                Height = BoxHeight,
                FontWeight = FontWeights.SemiBold,
                TextAlignment = TextAlignment.Center,
                VerticalAlignment = VerticalAlignment.Center,
                VerticalContentAlignment = VerticalAlignment.Center
            };
        }

        public void Show(double value)
        {
            Value = value;
            Mark(false);
            Box.Text = limits.Text(value);
        }

        private void HandleKey(KeyEventArgs arguments)
        {
            switch (arguments.Key)
            {
                case Key.Enter:
                    Commit();
                    break;
                case Key.Up:
                    Step(1);
                    break;
                case Key.Down:
                    Step(-1);
                    break;
                default:
                    return;
            }
            arguments.Handled = true;
        }

        public void Step(int steps)
        {
            Commit();
            if (Invalid) return;
            Apply(limits.Fit(Value + steps * limits.Step));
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
}
