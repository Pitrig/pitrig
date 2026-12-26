using System;
using System.Globalization;
using System.Text;

namespace Pitrig.SimHub
{
    internal static class PackedRow
    {
        public const int NoName = -1;

        private const char Separator = '|';

        public static string Join(string[] cells, int name)
        {
            var clean = Array.ConvertAll(cells, cell => cell?.Replace(Separator, '/') ?? string.Empty);
            var row = string.Join(Separator.ToString(), clean);
            var excess = Encoding.UTF8.GetByteCount(row) - FieldReader.ValueCapacity;
            if (excess <= 0 || name == NoName) return row;
            clean[name] = Shorten(clean[name], excess);
            return string.Join(Separator.ToString(), clean);
        }

        private static string Shorten(string text, int excess)
        {
            var letters = StringInfo.ParseCombiningCharacters(text);
            for (var count = letters.Length - 1; count > 0; count -= 1)
            {
                if (Encoding.UTF8.GetByteCount(text.Substring(letters[count])) >= excess) return text.Substring(0, letters[count]);
            }
            return string.Empty;
        }
    }
}
