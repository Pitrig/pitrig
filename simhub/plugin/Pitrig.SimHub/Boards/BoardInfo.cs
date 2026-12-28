using System;
using System.Globalization;

namespace Pitrig.SimHub
{
    internal sealed class BoardInfo
    {
        private const string UnreadState = "unsupported_schema";
        private const string LastFieldRead = ",protocol=";
        private const int BootDigits = 8;
        private const int ChipIdDigits = 12;

        public bool Whole { get; private set; }

        public string Board { get; private set; } = string.Empty;

        public string Firmware { get; private set; } = string.Empty;

        public bool SafeMode { get; private set; }

        public bool UnreadSettings { get; private set; }

        public FieldBoards Catalog { get; private set; } = FieldBoards.V1;

        public string Boot { get; private set; }

        public string ChipId { get; private set; } = string.Empty;

        public static BoardInfo Parse(string text)
        {
            var cutShort = !text.Contains(LastFieldRead);
            var logMixedIn = text.Contains(" ");
            var twoReplies = text.Contains(ControlProtocol.ControlPrefix);
            var info = new BoardInfo { Whole = !cutShort && !logMixedIn && !twoReplies };
            foreach (var pair in text.Split(','))
            {
                var separator = pair.IndexOf('=');
                if (separator <= 0) continue;
                var key = pair.Substring(0, separator);
                var value = pair.Substring(separator + 1);
                switch (key)
                {
                    case "board":
                        info.Board = value;
                        break;
                    case "firmware":
                        info.Firmware = value;
                        break;
                    case "safe_mode":
                        info.SafeMode = value == "1";
                        break;
                    case "boot":
                        if (value.Length == BootDigits) info.Boot = value;
                        break;
                    case "id":
                        if (value.Length == ChipIdDigits) info.ChipId = value;
                        break;
                    case "dashboard":
                    case "modules":
                    case "protocol":
                        info.UnreadSettings |= value.StartsWith(UnreadState, StringComparison.Ordinal);
                        break;
                    case "schema":
                        info.Catalog = int.TryParse(value, NumberStyles.Integer, CultureInfo.InvariantCulture,
                                           out var schema) &&
                                       schema >= TelemetryCatalog.LinkFieldTablesSchema
                            ? FieldBoards.V2
                            : FieldBoards.V1;
                        break;
                }
            }
            return info;
        }
    }
}
