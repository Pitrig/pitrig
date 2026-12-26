using System;
using System.Globalization;

namespace Pitrig.SimHub
{
    internal sealed class NumberLimits
    {
        private readonly double minimum;
        private readonly double maximum;
        private readonly int decimals;
        private readonly string format;

        public NumberLimits(double minimum, double maximum, double step, int decimals = 0)
        {
            this.minimum = minimum;
            this.maximum = maximum;
            this.decimals = decimals;
            Step = step;
            format = decimals == 0 ? "0" : "0." + new string('0', decimals);
        }

        public double Step { get; }

        public double Share(double number)
        {
            return Math.Max(0, Math.Min(1, (number - minimum) / (maximum - minimum)));
        }

        public double At(double share)
        {
            return Fit(minimum + Math.Round((maximum - minimum) * share / Step) * Step);
        }

        public string Text(double number)
        {
            return number.ToString(format, CultureInfo.InvariantCulture);
        }

        public bool Contains(double number)
        {
            return Math.Round(number, decimals) >= minimum && Math.Round(number, decimals) <= maximum;
        }

        public string Describe()
        {
            return UiText.SettingsLimits(
                minimum: Text(minimum),
                maximum: Text(maximum));
        }

        public double Fit(double number)
        {
            return Math.Max(minimum, Math.Min(maximum, Math.Round(number, decimals)));
        }
    }
}
