using System.Windows;
using System.Windows.Controls;

namespace Pitrig.SimHub
{
    internal sealed class PressPlate
    {
        private const double PushSize = 74;
        private const double ActionHeight = 63;
        private const double Gap = 18;
        private const double NameSize = 20;
        private const double NarrowestHalf = 400;

        private readonly Sketch<PushFace> push = PushArt.Of(PushSize);
        private readonly Sketch<ActionFace> action = ActionArt.Of(ActionHeight);
        private readonly TextBlock pressed = PageParts.Caption(string.Empty);
        private readonly TextBlock label = PageParts.Name(string.Empty, NameSize);
        private readonly TextBlock did = PageParts.Name(string.Empty, NameSize);
        private readonly TextBlock board = PageParts.Caption(UiText.ButtonsBoardDid);
        private readonly UIElement result;

        public PressPlate()
        {
            result = PageParts.Beside(action, Gap, Texts(board, did));
            Root = new Plate(new TileGrid(NarrowestHalf, PageParts.Beside(push, Gap, Texts(pressed, label)), result))
            {
                Padding = new Thickness(22, 18, 22, 18)
            };
        }

        public FrameworkElement Root { get; }

        public void Show(LastPress press)
        {
            var number = press == null || press.Number == 0 ? string.Empty : KnobLook.Whole(press.Number);
            push.Show(new PushFace { Text = number, Lit = press?.Lit == true });
            pressed.Text = press?.Turned == true ? UiText.ButtonsRotary : UiText.ButtonsJustPressed;
            pressed.Visibility = press == null ? Visibility.Collapsed : Visibility.Visible;
            label.Text = press == null ? UiText.ButtonsPressAny : press.Label;
            result.Visibility = press?.Did == null ? Visibility.Collapsed : Visibility.Visible;
            if (press?.Did == null) return;
            var idle = press.Deed == Deed.None;
            var ink = press.Turned ? ActionArt.Turning : press.Lit ? ActionArt.Lit : ActionArt.Plain;
            action.Show(new ActionFace { Deed = press.Deed, Ink = ink });
            board.Visibility = idle ? Visibility.Collapsed : Visibility.Visible;
            did.Text = press.Did;
            if (idle) did.Foreground = PageParts.ToneBrush(Tone.Waiting);
            else did.ClearValue(TextBlock.ForegroundProperty);
        }

        private static StackPanel Texts(params UIElement[] lines)
        {
            var texts = PageParts.Stack(lines);
            texts.VerticalAlignment = VerticalAlignment.Center;
            return texts;
        }
    }
}
