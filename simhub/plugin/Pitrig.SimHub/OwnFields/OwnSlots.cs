using System.Linq;

namespace Pitrig.SimHub
{
    internal static class OwnSlots
    {
        public const int Nowhere = -1;

        private const string Letters = TelemetryCatalog.OwnFieldLetters;
        private const string Marks = TelemetryCatalog.OwnFieldMarks;

        private static readonly string[] Ids =
            Letters.SelectMany(letter => Marks.Select(mark => string.Concat(letter, mark))).ToArray();

        public static readonly int First = TelemetryCatalog.Fields.Length;

        public static readonly int Total = First + Ids.Length;

        public static bool Holds(int index)
        {
            return index >= First;
        }

        public static int Of(string id)
        {
            if (id == null || id.Length != ConfigurationContract.OwnFieldIdCapacity - 1) return Nowhere;
            var letter = Letters.IndexOf(id[0]);
            var mark = Marks.IndexOf(id[1]);
            return letter < 0 || mark < 0 ? Nowhere : First + letter * Marks.Length + mark;
        }

        public static string WireId(int index)
        {
            return Holds(index) ? Ids[index - First] : TelemetryCatalog.Fields[index].WireId;
        }
    }
}
