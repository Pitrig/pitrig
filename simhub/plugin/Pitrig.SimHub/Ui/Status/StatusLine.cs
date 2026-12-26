using System;

namespace Pitrig.SimHub
{
    internal sealed class StatusLine
    {
        public StatusLine(string key, Tone tone, string title, string detail = null, string action = null, Action run = null)
        {
            Key = key;
            Tone = tone;
            Title = title;
            Detail = detail;
            Action = action;
            Run = run;
        }

        public string Key { get; }

        public Tone Tone { get; }

        public string Title { get; }

        public string Detail { get; }

        public string Action { get; }

        public Action Run { get; }
    }
}
