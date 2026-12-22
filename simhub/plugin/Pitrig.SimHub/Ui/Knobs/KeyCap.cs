using System;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;

namespace Pitrig.SimHub
{
    internal sealed class KeyCap
    {
        private const string Empty = "?";
        private const double CapWidth = 84;
        private const double CapHeight = 50;
        private const double KeySize = 16;

        private static readonly Brush Edge = KnobLook.Veil(0x80);

        private readonly TextBlock key = new TextBlock
        {
            FontSize = KeySize,
            FontWeight = FontWeights.SemiBold,
            TextAlignment = TextAlignment.Center,
            TextTrimming = TextTrimming.CharacterEllipsis
        };
        private readonly Tile cap;
        private readonly Action<int> choose;
        private int shown;
        private bool listening;

        public KeyCap(string caption, Action<int> choose)
        {
            this.choose = choose;
            cap = new Tile(key, () => Listen(true))
            {
                Width = CapWidth,
                Height = CapHeight,
                Padding = new Thickness(6, 4, 6, 4),
                BorderThickness = new Thickness(1.5, 1.5, 1.5, 5),
                HorizontalContentAlignment = HorizontalAlignment.Center
            };
            cap.PreviewKeyDown += Pressed;
            cap.LostKeyboardFocus += (sender, arguments) => Listen(false);
            var label = PageParts.Caption(caption);
            label.TextAlignment = TextAlignment.Center;
            Content = PageParts.Stack(cap, label);
            Content.Margin = new Thickness(0, 6, 10, 0);
        }

        public FrameworkElement Content { get; }

        public void Show(int virtualKey)
        {
            shown = virtualKey;
            if (!listening) Draw();
        }

        private void Listen(bool listen)
        {
            listening = listen;
            if (listen) cap.Focus();
            Draw();
        }

        private void Draw()
        {
            key.Text = listening ? "…" : shown == 0 ? Empty : KeyCodes.Name(shown);
            cap.ToolTip = UiText.KnobsPressKey;
            cap.Mark(listening ? PageParts.ToneBrush(Tone.Good) : shown == 0 ? PageParts.ToneBrush(Tone.Waiting) : Edge);
        }

        private void Pressed(object sender, KeyEventArgs arguments)
        {
            if (!listening) return;
            arguments.Handled = true;
            if (arguments.IsRepeat) return;
            var pressed = arguments.Key == Key.System ? arguments.SystemKey : arguments.Key;
            if (pressed == Key.ImeProcessed) pressed = arguments.ImeProcessedKey;
            if (pressed == Key.Clear) pressed = Key.NumPad5;
            if (IsModifier(pressed)) return;
            var virtualKey = pressed == Key.Escape ? 0 : KeyInterop.VirtualKeyFromKey(pressed);
            Listen(false);
            if (virtualKey != 0) choose(virtualKey);
        }

        private static bool IsModifier(Key key)
        {
            return key >= Key.LeftShift && key <= Key.RightAlt || key == Key.LWin || key == Key.RWin;
        }
    }
}
