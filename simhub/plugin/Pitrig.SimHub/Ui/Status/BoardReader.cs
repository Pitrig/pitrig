using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;

namespace Pitrig.SimHub
{
    internal sealed class BoardReader
    {
        private const string Nowhere = "none";
        private const int SpeedLastsMs = 1000;

        private readonly UpdateLines updates;
        private readonly Func<string> configurator;
        private readonly Dictionary<string, string> seen = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        private readonly Dictionary<string, string> speeds = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        private int speedsAt = Environment.TickCount;
        private bool playing;
        private BoardFace live;

        public BoardReader(UpdateLines updates, Func<string> configurator)
        {
            this.updates = updates;
            this.configurator = configurator;
        }

        public static List<BoardView> SwitchedOff()
        {
            return new List<BoardView> { Missing(UiText.StatusSwitchedOff, null) };
        }

        public List<BoardView> Read(PluginHub hub, int lit)
        {
            playing = hub.RunningGame != null;
            live = new BoardFace { Screen = playing ? BoardScreen.Live : BoardScreen.Ready, Gear = hub.Status?.Gear, Lit = lit };
            if (!playing) live.Gear = null;
            var described = hub.Boards.Describe();
            foreach (var board in described.Where(board => board.Board.Length > 0)) seen[board.Port] = board.Board;
            var busy = hub.Boards.BusyPorts();
            var held = hub.Link.HeldPorts();
            var silent = hub.Boards.SilentPorts().Where(item => !Among(busy.Concat(held), item.Port)).ToList();
            var unknown = hub.Boards.UnknownPorts();
            var elsewhere = unknown.Select(item => item.Port).Concat(silent.Select(item => item.Port)).Concat(busy).ToList();
            var shown = described.Where(board => !Waiting(board) || !Among(elsewhere, board.Port)).ToList();
            var fed = shown.Select(board => board.Port).ToList();
            var views = shown.Select(board => Describe(hub, board))
                .Concat(held.Where(port => !Among(fed, port)).Select(port => Held(hub, port)))
                .Concat(busy.Select(Busy))
                .Concat(silent.Select(item => Silent(hub, item)))
                .OrderBy(view => view.Port.Length).ThenBy(view => view.Port, StringComparer.OrdinalIgnoreCase).ToList();
            if (views.Count == 0) views.Add(Missing(UiText.StatusNoBoard, UiText.StatusNoBoardHint));
            views.AddRange(unknown.Select(item => Unknown(hub, item)));
            return views;
        }

        private static bool Waiting(BoardStatus board)
        {
            return board.State != BoardState.Streaming && board.State != BoardState.SafeMode;
        }

        private static bool Among(IEnumerable<string> ports, string port)
        {
            return ports.Any(item => string.Equals(item, port, StringComparison.OrdinalIgnoreCase));
        }

        private static BoardView Missing(string title, string hint)
        {
            return new BoardView
            {
                Port = Nowhere,
                Title = title,
                Shape = BoardShape.Missing,
                Tone = Tone.Idle,
                Loose = true,
                Note = hint == null ? null : new StatusLine(Nowhere, Tone.Idle, null, hint)
            };
        }

        private BoardView Of(string port, Tone tone, StatusLine note)
        {
            var model = seen.TryGetValue(port, out var id) ? BoardModel.Of(id) : null;
            return new BoardView
            {
                Port = port,
                Title = model?.Name ?? port,
                Place = model == null ? null : port,
                Shape = model?.Shape ?? BoardShape.Unknown,
                Face = live,
                Tone = tone,
                Note = note
            };
        }

        private BoardView Troubled(string port, BoardScreen screen, StatusLine note)
        {
            var view = Of(port, Tone.Problem, note);
            view.Face = new BoardFace { Screen = screen, Alarmed = true };
            view.Broken = true;
            return view;
        }

        private BoardView Describe(PluginHub hub, BoardStatus board)
        {
            if (board.State == BoardState.SafeMode)
            {
                return Troubled(board.Port, BoardScreen.Warning,
                    Note(Tone.Problem, UiText.StatusSafeMode, configurator(), StatusReader.OpenConfigurator));
            }
            if (Waiting(board))
            {
                var connecting = Of(board.Port, Tone.Waiting, Note(Tone.Waiting, UiText.StatusConnecting));
                connecting.Face = default(BoardFace);
                return connecting;
            }
            var view = Of(board.Port, Tone.Good, playing ? null : Note(Tone.Good, UiText.StatusStartGame));
            view.Place = UiText.StatusPlace(port: board.Port, firmware: board.Firmware);
            view.Moving = playing;
            view.Update = updates.Board(hub, board);
            if (!playing) return view;
            view.Values = board.Fields.ToString(CultureInfo.InvariantCulture);
            view.Speed = Speed(board);
            return view;
        }

        private string Speed(BoardStatus board)
        {
            var now = Environment.TickCount;
            if (now - speedsAt >= SpeedLastsMs)
            {
                speeds.Clear();
                speedsAt = now;
            }
            if (!speeds.TryGetValue(board.Port, out var speed))
            {
                speeds[board.Port] = speed = (board.BytesPerSecond / 1000).ToString("0.0", CultureInfo.InvariantCulture);
            }
            return speed;
        }

        private BoardView Held(PluginHub hub, string port)
        {
            var view = Of(port, Tone.Elsewhere, Note(Tone.Elsewhere, UiText.StatusInConfigurator));
            view.Held = true;
            view.Moving = playing && hub.Link.FieldCount > 0;
            if (!view.Moving) view.Face = new BoardFace { Screen = BoardScreen.Ready };
            return view;
        }

        private BoardView Busy(string port)
        {
            return Troubled(port, BoardScreen.Dark, Note(Tone.Problem, UiText.StatusPortBusy));
        }

        private BoardView Silent(PluginHub hub, SilentStatus item)
        {
            var detail = item.Trying ? UiText.StatusTrying
                : item.RetrySeconds < 0 ? UiText.StatusUnplug
                : UiText.StatusRetryIn(item.RetrySeconds);
            var view = Troubled(item.Port, BoardScreen.Dark, Note(item.Trying ? Tone.Waiting : Tone.Problem, detail,
                UiText.StatusTryNow, () => hub.Boards.TryNow(item.Port)));
            view.Place = view.Place == null ? null : view.Title;
            view.Title = UiText.StatusSilent(item.Port);
            return view;
        }

        private static BoardView Unknown(PluginHub hub, UnknownPort item)
        {
            var hint = item.Occupied ? UiText.StatusUnknownPortBusy
                : item.Foreign ? UiText.StatusForeignPort
                : UiText.StatusUnknownPortHint;
            return new BoardView
            {
                Port = item.Port,
                Title = UiText.StatusUnknownPort(item.Port),
                Shape = BoardShape.Unknown,
                Tone = item.Checking ? Tone.Waiting : Tone.Idle,
                Loose = true,
                Note = item.Checking
                    ? Note(Tone.Waiting, UiText.StatusTrying)
                    : new StatusLine(item.Port, Tone.Idle, null, hint, UiText.StatusCheckPort, () => hub.Boards.TryNow(item.Port))
            };
        }

        private static StatusLine Note(Tone tone, string text, string action = null, Action run = null)
        {
            return new StatusLine(string.Empty, tone, text, null, action, run);
        }
    }
}
