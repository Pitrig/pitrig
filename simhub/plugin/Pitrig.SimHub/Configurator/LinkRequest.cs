using System;
using System.Collections.Generic;
using System.Globalization;
using System.Text;

namespace Pitrig.SimHub
{
    internal sealed class LinkDesired
    {
        public HashSet<string> Holds { get; set; }

        public long Sequence { get; set; }

        public InputMapping Wiring { get; set; }
    }

    internal sealed class LinkRelease
    {
        public string Port { get; set; }

        public int BaudRate { get; set; }

        public int[] Fields { get; set; }
    }

    internal sealed class LinkRequest
    {
        public int[] Fields { get; private set; }

        public HashSet<string> Holds { get; } = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        public List<LinkRelease> Releases { get; } = new List<LinkRelease>();

        public long Sequence { get; private set; }

        public bool Inputs { get; private set; }

        public InputMapping Wiring { get; private set; }

        public OwnFieldSet Own { get; private set; }

        public string Find { get; private set; }

        public static LinkRequest Parse(byte[] buffer, int offset, int count, bool formulasAllowed)
        {
            var request = new LinkRequest();
            var wired = false;
            var described = false;
            string turns = null;
            string fields = null;
            ProfileChoices profiles = null;
            var catalog = FieldBoards.V1;
            var buttons = new List<KeyValuePair<int, string>>();
            var positions = new List<KeyValuePair<int, string>>();
            var names = new List<KeyValuePair<int, string>>();
            var does = new List<KeyValuePair<int, string>>();
            List<string> own = null;
            foreach (var raw in Encoding.UTF8.GetString(buffer, offset, count).Split('\n'))
            {
                var separator = raw.IndexOf('=');
                if (separator <= 0) continue;
                var key = raw.Substring(0, separator).Trim();
                var value = raw.Substring(separator + 1).Trim();
                switch (key)
                {
                    case "seq":
                        long.TryParse(value, NumberStyles.Integer, CultureInfo.InvariantCulture, out var number);
                        request.Sequence = number;
                        break;
                    case "fields":
                        fields = value;
                        break;
                    case "schema":
                        if (int.TryParse(value, NumberStyles.Integer, CultureInfo.InvariantCulture, out var schema) &&
                            schema >= TelemetryCatalog.LinkFieldTablesSchema)
                        {
                            catalog = FieldBoards.V2;
                        }
                        break;
                    case "hold":
                        if (value.Length > 0) request.Holds.Add(value);
                        break;
                    case "inputs":
                        request.Inputs = value == "1";
                        break;
                    case "wiring":
                        wired = value == "1";
                        break;
                    case "button":
                        Numbered(value, buttons);
                        break;
                    case "position":
                        Numbered(value, positions);
                        break;
                    case "described":
                        described = value == "1";
                        break;
                    case "name":
                        Numbered(value, names);
                        break;
                    case "does":
                        Numbered(value, does);
                        break;
                    case "turns":
                        turns = value;
                        break;
                    case "profiles":
                        if (int.TryParse(value, NumberStyles.Integer, CultureInfo.InvariantCulture, out var fallback))
                            profiles = new ProfileChoices(fallback);
                        break;
                    case "profile":
                        Choose(value, profiles);
                        break;
                    case "own":
                        own = own ?? new List<string>();
                        if (value.Length > 0) own.Add(value);
                        break;
                    case "find":
                        request.Find = value;
                        break;
                    case "release":
                        var release = Release(value);
                        if (release != null) request.Releases.Add(release);
                        break;
                }
            }
            if (own != null) request.Own = OwnFieldSet.Read(own, formulasAllowed);
            if (wired) request.Wiring = InputMapping.Of(buttons, positions, described ? names : null, described ? does : null, turns,
                profiles, request.Own);
            if (fields != null) request.Fields = CatalogIndex.OfWireIds(fields, catalog, request.Own);
            return request;
        }

        private static void Choose(string value, ProfileChoices profiles)
        {
            var row = new List<KeyValuePair<int, string>>();
            Numbered(value, row);
            foreach (var pair in row)
            {
                var names = pair.Value.Split(ProfileChoices.Separator);
                profiles?.Add(names[0], names.Length > 1 ? names[1] : string.Empty, pair.Key);
            }
        }

        private static void Numbered(string value, List<KeyValuePair<int, string>> entries)
        {
            var colon = value.IndexOf(':');
            if (colon <= 0 || !int.TryParse(value.Substring(0, colon), NumberStyles.Integer, CultureInfo.InvariantCulture,
                    out var number))
            {
                return;
            }
            entries.Add(new KeyValuePair<int, string>(number, value.Substring(colon + 1)));
        }

        private static LinkRelease Release(string value)
        {
            var at = value.IndexOf('@');
            if (at <= 0) return null;
            var colon = value.IndexOf(':', at);
            var rate = colon < 0 ? value.Substring(at + 1) : value.Substring(at + 1, colon - at - 1);
            if (!int.TryParse(rate, NumberStyles.Integer, CultureInfo.InvariantCulture, out var baudRate) ||
                baudRate <= 0)
            {
                return null;
            }
            return new LinkRelease
            {
                Port = value.Substring(0, at),
                BaudRate = baudRate,
                Fields = colon < 0 ? null : CatalogIndex.OfWireIds(value.Substring(colon + 1))
            };
        }
    }
}
