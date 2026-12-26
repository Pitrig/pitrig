using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using SimHub.Plugins;

namespace Pitrig.SimHub
{
    internal sealed class PropertySearch
    {
        private const int MaximumRows = 60;
        private const double RefreshMs = 500;
        private const double RepeatMs = 5000;
        private const char Tab = '\t';

        private static readonly char[] Spaces = { ' ' };

        private volatile string asked = string.Empty;
        private volatile Found found;
        private volatile bool searching;
        private double answerAt;
        private double searchAt;

        public void Ask(string query)
        {
            asked = query ?? string.Empty;
        }

        public IEnumerable<string> Answer(PluginManager manager, PropertyNames names, double now)
        {
            var query = asked;
            if (query.Length == 0) return Enumerable.Empty<string>();
            var latest = found;
            var answered = latest != null && latest.Query == query;
            if (!searching && (!answered || now >= searchAt)) Search(names.All(manager, now), query, now);
            if (!answered) answerAt = now;
            if (!answered || now < answerAt) return Enumerable.Empty<string>();
            answerAt = now + RefreshMs;
            return Pages(latest, manager);
        }

        private void Search(List<string> names, string query, double now)
        {
            searching = true;
            searchAt = now + RepeatMs;
            Task.Run(() =>
            {
                try
                {
                    found = Found.In(names, query);
                }
                finally
                {
                    searching = false;
                }
            });
        }

        private static IEnumerable<string> Pages(Found found, PluginManager manager)
        {
            var head = "query=" + found.Query + "\ntotal=" + found.Total.ToString(FieldReader.Culture) + "\n";
            return LinkPages.Of(head, found.Names.Select((name, place) => Row(manager, name, place)));
        }

        private static string Row(PluginManager manager, string name, int place)
        {
            var head = "row=" + place.ToString(FieldReader.Culture) + Tab + name + Tab;
            try
            {
                var value = manager.GetPropertyValue(name);
                return value == null ? head + Tab : head + OwnText.LetterOf(value) + Tab + OwnText.Line(value);
            }
            catch (Exception)
            {
                return head + Tab;
            }
        }

        private sealed class Found
        {
            public string Query { get; private set; }

            public int Total { get; private set; }

            public string[] Names { get; private set; }

            public static Found In(List<string> names, string query)
            {
                var words = query.Split(Spaces, StringSplitOptions.RemoveEmptyEntries);
                var matches = names
                    .Where(name => words.All(word => name.IndexOf(word, StringComparison.OrdinalIgnoreCase) >= 0))
                    .Distinct(StringComparer.OrdinalIgnoreCase)
                    .OrderBy(name => name.Length)
                    .ThenBy(name => name, StringComparer.OrdinalIgnoreCase)
                    .ToList();
                return new Found { Query = query, Total = matches.Count, Names = matches.Take(MaximumRows).ToArray() };
            }
        }
    }
}
