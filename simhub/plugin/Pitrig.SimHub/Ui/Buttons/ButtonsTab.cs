using System;
using System.Collections.Generic;
using System.Linq;
using System.Windows;
using System.Windows.Controls;

namespace Pitrig.SimHub
{
    internal sealed class ButtonsTab
    {
        private const double NarrowestTile = 360;
        private const double NarrowestTiles = 560;
        private const double RotaryWidth = 250;
        private const double EmptySize = 15;

        private readonly InputState inputs;
        private readonly Func<List<BoardStatus>> boards;
        private readonly KnobEngine knobs;
        private readonly StateLine shared = new StateLine();
        private readonly Plate sharedPlate;
        private readonly PressPlate press = new PressPlate();
        private readonly RotaryTile rotary = new RotaryTile();
        private readonly StackPanel yours = new StackPanel();
        private List<ButtonTile> tiles = new List<ButtonTile>();
        private string signature;

        public ButtonsTab(InputState inputs, Func<List<BoardStatus>> boards, KnobEngine knobs, Action openKnobs)
        {
            this.inputs = inputs;
            this.boards = boards;
            this.knobs = knobs;
            sharedPlate = new Plate(shared);
            var experts = PageParts.Label(UiText.ButtonsExperts, PageParts.Caption(UiText.ButtonsExpertsText));
            Content = PageParts.Page(ControlStrip.ForBoard(openKnobs), press.Root, sharedPlate, new SplitPanel(yours, NarrowestTiles, rotary.Root, RotaryWidth),
                new Plate(experts));
        }

        public UIElement Content { get; }

        public void Show()
        {
            var snapshot = inputs.Snapshot();
            press.Show(LastPress.Of(snapshot));
            rotary.Show(snapshot);
            shared.Show(Tone.Elsewhere, SharedInputs.InAnyGame(snapshot, knobs));
            sharedPlate.Visibility = shared.Visibility;
            var ports = ButtonRows.Build(snapshot);
            var names = ports.Count > 1 ? Captions() : new Dictionary<string, string>();
            Func<string, string> caption = port => names.TryGetValue(port, out var text) ? text : port;
            var next = ButtonRows.Signature(ports, caption);
            if (next != signature)
            {
                signature = next;
                Rebuild(ports, caption);
            }
            foreach (var tile in tiles)
            {
                var port = ports.FirstOrDefault(item => item.Port == tile.Port);
                tile.Show(port != null && ((port.Held | port.Recent) & tile.Bit) != 0);
            }
        }

        private Dictionary<string, string> Captions()
        {
            var result = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            foreach (var board in boards())
            {
                if (!string.IsNullOrEmpty(board.Board)) result[board.Port] = BoardModel.Of(board.Board).Name + " · " + board.Port;
            }
            return result;
        }

        private void Rebuild(List<PortRows> ports, Func<string, string> caption)
        {
            yours.Children.Clear();
            tiles = ports.SelectMany(port => port.Rows.Select(row => new ButtonTile(port.Port, row))).ToList();
            if (ports.Count == 0) yours.Children.Add(Empty());
            foreach (var port in ports)
            {
                var margin = yours.Children.Count > 0 ? PageParts.BlockMargin : new Thickness(0);
                if (ports.Count > 1)
                {
                    var name = PageParts.Caption(caption(port.Port));
                    name.Margin = new Thickness(4, margin.Top, 0, 6);
                    yours.Children.Add(name);
                    margin = new Thickness(0);
                }
                var own = tiles.Where(tile => tile.Port == port.Port).Select(tile => (UIElement)tile.Root).ToArray();
                yours.Children.Add(new TileGrid(NarrowestTile, own) { Margin = margin });
            }
        }

        private static UIElement Empty()
        {
            var title = PageParts.Name(UiText.ButtonsNone, EmptySize);
            title.Margin = new Thickness(0, 0, 0, TileGrid.Gap);
            var way = new StepRow(UiText.ButtonsWayOpen, UiText.ButtonsWayChoose, UiText.ButtonsWayPress, UiText.ButtonsWaySave);
            return new Plate(PageParts.Stack(title, way.Root));
        }
    }
}
