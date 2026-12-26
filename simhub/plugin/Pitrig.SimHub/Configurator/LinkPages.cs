using System.Collections.Generic;
using System.Text;

namespace Pitrig.SimHub
{
    internal static class LinkPages
    {
        private const int Capacity = TelemetryCatalog.LinkMaximumPayload - 32;

        public static IEnumerable<string> Of(string head, IEnumerable<string> rows)
        {
            var page = new StringBuilder(head);
            var headBytes = Encoding.UTF8.GetByteCount(head);
            var bytes = headBytes;
            var started = false;
            foreach (var row in rows)
            {
                var needed = Encoding.UTF8.GetByteCount(row) + 1;
                if (headBytes + needed > Capacity) continue;
                if (bytes + needed > Capacity)
                {
                    yield return page.ToString();
                    page.Clear().Append(head);
                    bytes = headBytes;
                }
                page.Append(row).Append('\n');
                bytes += needed;
                started = true;
            }
            if (bytes > headBytes || !started) yield return page.ToString();
        }
    }
}
