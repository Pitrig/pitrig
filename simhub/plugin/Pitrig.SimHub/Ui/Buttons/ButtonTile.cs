using System.Windows;

namespace Pitrig.SimHub
{
    internal sealed class ButtonTile
    {
        public const double PushSize = 54;
        public const double Gap = 16;

        private const double ActionHeight = 42;
        private const double NameSize = 14.5;

        private readonly Plate root;
        private readonly Sketch<PushFace> push = PushArt.Of(PushSize);
        private readonly Sketch<ActionFace> action = ActionArt.Of(ActionHeight);
        private readonly ButtonRow row;

        public ButtonTile(string port, ButtonRow row)
        {
            this.row = row;
            Port = port;
            action.Visibility = row.Deed == null ? Visibility.Collapsed : Visibility.Visible;
            var name = row.Deed == Deed.None ? PageParts.Caption(row.Text) : PageParts.Name(row.Text, NameSize);
            var texts = PageParts.Stack(name, PageParts.Caption(row.Label));
            texts.VerticalAlignment = VerticalAlignment.Center;
            root = new Plate(PageParts.Beside(push, Gap, PageParts.Beside(action, Gap, texts))) { Padding = new Thickness(13, 11, 13, 11) };
            Show(false);
        }

        public FrameworkElement Root => root;

        public string Port { get; }

        public uint Bit => row.Bit;

        public void Show(bool lit)
        {
            push.Show(new PushFace { Text = KnobLook.Whole(row.Number), Lit = lit });
            action.Show(new ActionFace { Deed = row.Deed ?? Deed.None, Ink = lit ? ActionArt.Lit : ActionArt.Plain });
            root.Mark(lit ? PageParts.ToneBrush(Tone.Good) : null);
        }
    }
}
