using System.Collections.Generic;

namespace Pitrig.SimHub
{
    internal sealed class BoardView
    {
        public string Port { get; set; }

        public string Title { get; set; }

        public string Place { get; set; }

        public BoardShape Shape { get; set; }

        public BoardFace Face { get; set; }

        public string Values { get; set; }

        public string Speed { get; set; }

        public StatusLine Note { get; set; }

        public StatusLine Update { get; set; }

        public Tone Tone { get; set; }

        public bool Moving { get; set; }

        public bool Broken { get; set; }

        public bool Held { get; set; }

        public bool Loose { get; set; }
    }

    internal sealed class StatusView
    {
        public StatusLine Head { get; set; }

        public List<StatusLine> Notices { get; set; }

        public string Game { get; set; }

        public bool Playing { get; set; }

        public string Rate { get; set; }

        public StatusLine Configurator { get; set; }

        public bool Passing { get; set; }

        public List<BoardView> Boards { get; set; }

        public int Lit { get; set; }

        public string Shifts { get; set; }
    }
}
