using System;
using System.Globalization;

namespace Pitrig.SimHub
{
    internal interface IFieldSource
    {
        string Get(int index);
    }

    internal sealed class PortValues : IFieldSource
    {
        private static readonly int ButtonsIndex = IndexOf(FieldComputation.InputButtons);
        private static readonly int SwitchIndex = IndexOf(FieldComputation.InputSwitch);
        private static readonly int ProfileIndex = IndexOf(FieldComputation.LedProfile);

        private readonly FieldValues values;
        private readonly InputState inputs;
        private readonly string port;
        private readonly Func<OwnFieldSet> own;
        private uint buttons;
        private string buttonsText = Text(0);
        private int position;
        private string positionText = Text(0);
        private int profile;
        private string profileText = string.Empty;

        public PortValues(FieldValues values, InputState inputs, string port, Func<OwnFieldSet> own = null)
        {
            this.values = values;
            this.inputs = inputs;
            this.port = port;
            this.own = own ?? (() => inputs.Own(port));
        }

        public string Get(int index)
        {
            if (index == ButtonsIndex) return Buttons();
            if (index == SwitchIndex) return Switch();
            if (index == ProfileIndex) return Profile();
            if (OwnSlots.Holds(index)) return values.Own.Text(own()?.At(index));
            return values.Get(index);
        }

        private string Buttons()
        {
            var current = inputs.TakeButtons(port);
            if (current == buttons) return buttonsText;
            buttons = current;
            buttonsText = Text(current);
            return buttonsText;
        }

        private string Switch()
        {
            var current = inputs.Position(port);
            if (current == position) return positionText;
            position = current;
            positionText = Text(current);
            return positionText;
        }

        private string Profile()
        {
            var current = inputs.Profile(port);
            if (current == profile) return profileText;
            profile = current;
            profileText = current > 0 ? Text(current) : string.Empty;
            return profileText;
        }

        private static string Text(long number)
        {
            return number.ToString(CultureInfo.InvariantCulture);
        }

        private static int IndexOf(FieldComputation computation)
        {
            return Array.FindIndex(TelemetryCatalog.Fields, field => field.Computation == computation);
        }
    }
}
