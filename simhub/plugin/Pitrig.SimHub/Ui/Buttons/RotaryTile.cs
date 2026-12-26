using System.Linq;
using System.Windows;
using System.Windows.Controls;

namespace Pitrig.SimHub
{
    internal sealed class RotaryTile
    {
        private const double DialSize = 196;
        private const double ActionHeight = 42;
        private const double NameSize = 15;

        private readonly KnobDial dial = new KnobDial(DialSize);
        private readonly Sketch<ActionFace> action = ActionArt.Of(ActionHeight);
        private readonly TextBlock turns = Centred(PageParts.Caption(string.Empty));
        private readonly TextBlock hint = Centred(PageParts.Caption(string.Empty));

        public RotaryTile()
        {
            action.Show(new ActionFace { Deed = Deed.NextPage, Ink = ActionArt.Turning });
            hint.Margin = PageParts.RowMargin;
            action.Margin = new Thickness(0, 6, 0, 4);
            Root = new Plate(PageParts.Stack(Centred(PageParts.Name(UiText.ButtonsRotary, NameSize)), dial, action, turns, hint));
        }

        public FrameworkElement Root { get; }

        public void Show(InputSnapshot snapshot)
        {
            var present = snapshot.Position > 0 || snapshot.Ports.Any(port => port.Mapping.Positions.Count > 0);
            Root.Visibility = present ? Visibility.Visible : Visibility.Collapsed;
            if (!present) return;
            var block = snapshot.Ports.Select(port => port.Mapping.Turns).FirstOrDefault(text => !string.IsNullOrEmpty(text));
            dial.Show(KnobFace.Switch(snapshot.Position));
            action.Visibility = block == null ? Visibility.Collapsed : Visibility.Visible;
            var other = UiText.ButtonsRotaryHint(UiText.TabsKnobs);
            hint.Text = block == null ? other : UiText.ButtonsRotaryPages + " " + other;
            turns.Text = block != null ? UiText.ButtonsTurns(block) : snapshot.Position > 0 ? string.Empty : UiText.ButtonsNoPosition;
        }

        private static TextBlock Centred(TextBlock text)
        {
            text.TextAlignment = TextAlignment.Center;
            return text;
        }
    }
}
