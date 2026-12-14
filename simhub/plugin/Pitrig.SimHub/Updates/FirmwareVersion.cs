using System;
using System.Linq;
using System.Reflection;
using System.Text.RegularExpressions;

namespace Pitrig.SimHub
{
    internal static class FirmwareVersion
    {
        private const string MetadataKey = "PitrigFirmware";

        private static readonly Regex Numbers = new Regex(@"^\s*v?(\d+)\.(\d+)\.(\d+)", RegexOptions.CultureInvariant);

        public static string Expected { get; } = typeof(FirmwareVersion).Assembly
            .GetCustomAttributes<AssemblyMetadataAttribute>()
            .Where(attribute => attribute.Key == MetadataKey)
            .Select(attribute => attribute.Value)
            .FirstOrDefault() ?? string.Empty;

        public static bool IsOlder(string board)
        {
            return IsOlder(board, Expected);
        }

        public static bool IsOlder(string board, string expected)
        {
            var have = Parse(board);
            var want = Parse(expected);
            if (have == null || want == null) return false;
            for (var index = 0; index < have.Length; index += 1)
            {
                if (have[index] != want[index]) return have[index] < want[index];
            }
            return false;
        }

        public static string Plain(string text)
        {
            var numbers = Parse(text);
            return numbers == null ? null : string.Join(".", numbers);
        }

        private static int[] Parse(string text)
        {
            var match = Numbers.Match(text ?? string.Empty);
            if (!match.Success) return null;
            var numbers = new int[3];
            for (var index = 0; index < numbers.Length; index += 1)
            {
                if (!int.TryParse(match.Groups[index + 1].Value, out numbers[index])) return null;
            }
            return numbers;
        }
    }
}
