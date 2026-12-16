using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;

namespace Pitrig.SimHub
{
    internal static class Subscription
    {
        private const string DefaultTextBinding = "vehicle.speed";
        private const string Modifiers = "\"modifiers\"";
        private const string Controls = "\"controls\"";

        private static readonly Regex Binding =
            new Regex("\"binding\"\\s*:\\s*\"([^\"\\\\]+)\"", RegexOptions.CultureInvariant);

        private static readonly Regex TableWire =
            new Regex("\"(?:wire|source)\"\\s*:\\s*\"([0-9A-Za-z]{1,2})\"", RegexOptions.CultureInvariant);

        private static readonly Regex DerivedEntry =
            new Regex("\\{[^{}]*\"derived\"\\s*:\\s*\"(?!none\")[^{}]*\\}", RegexOptions.CultureInvariant);

        private static readonly Regex EntryWire =
            new Regex("\"wire\"\\s*:\\s*\"([0-9A-Za-z]{1,2})\"", RegexOptions.CultureInvariant);

        private static readonly Regex TrackMap =
            new Regex("\"type\"\\s*:\\s*\"track_map\"", RegexOptions.CultureInvariant);

        public static int[] Of(FieldBoards board, params string[] documents)
        {
            var present = documents.Where(document => !string.IsNullOrEmpty(document)).ToArray();
            return board == FieldBoards.V1 ? OfNames(present) : OfTables(present);
        }

        private static int[] OfTables(string[] documents)
        {
            var derived = new HashSet<string>(documents
                .SelectMany(document => DerivedEntry.Matches(document).Cast<Match>())
                .Select(entry => EntryWire.Match(entry.Value).Groups[1].Value));
            var wires = documents.SelectMany(document => TableWire.Matches(document).Cast<Match>())
                .Select(match => match.Groups[1].Value)
                .Where(wire => !derived.Contains(wire));
            return CatalogIndex.OfWireIds(string.Join(",", wires));
        }

        private static int[] OfNames(string[] documents)
        {
            var names = new List<string> { DefaultTextBinding };
            foreach (var document in documents)
            {
                foreach (Match match in Binding.Matches(document)) names.Add(match.Groups[1].Value);
                if (document.IndexOf(Modifiers, StringComparison.Ordinal) >= 0) names.AddRange(TelemetryCatalog.ImpliedLapTimer);
                if (document.IndexOf(Controls, StringComparison.Ordinal) >= 0) names.AddRange(TelemetryCatalog.ImpliedControls);
                if (TrackMap.IsMatch(document)) names.AddRange(TelemetryCatalog.ImpliedTrackMap);
            }
            return CatalogIndex.OfNames(names);
        }
    }
}
