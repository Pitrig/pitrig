using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;
using Microsoft.Win32;

namespace Pitrig.SimHub
{
    internal static class SteamGames
    {
        private const string Steam = @"HKEY_CURRENT_USER\Software\Valve\Steam";
        private const string SteamPath = "SteamPath";
        private const string Libraries = @"steamapps\libraryfolders.vdf";
        private const string Common = @"steamapps\common";

        private static readonly Regex LibraryPath = new Regex("\"path\"\\s+\"([^\"]+)\"", RegexOptions.CultureInvariant);

        public static IEnumerable<string> Folders(string game)
        {
            return Roots().Select(root => Path.Combine(root, Common, game));
        }

        private static IEnumerable<string> Roots()
        {
            if (!(Registry.GetValue(Steam, SteamPath, null) is string steam)) yield break;
            yield return steam;
            var list = Path.Combine(steam, Libraries);
            if (!File.Exists(list)) yield break;
            foreach (Match library in LibraryPath.Matches(File.ReadAllText(list)))
            {
                yield return library.Groups[1].Value.Replace(@"\\", @"\");
            }
        }
    }
}
