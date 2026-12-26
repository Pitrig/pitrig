using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;

namespace Pitrig.SimHub
{
    internal static class Deeds
    {
        private const string Block = "{block}";
        private const string Screen = "{screen}";
        private const string PageMark = ": ";

        private static readonly Dictionary<string, Deed> Known = new[]
        {
            Words(UiText.ActionsNextScreen, Deed.NextScreen),
            Words(UiText.ActionsPreviousScreen, Deed.PreviousScreen),
            Words(UiText.ActionsHomeScreen, Deed.HomeScreen),
            Words(UiText.ActionsDisplayBrighter, Deed.Brighter),
            Words(UiText.ActionsDisplayDimmer, Deed.Dimmer),
            Words(UiText.ActionsLedsBrighter, Deed.LightsBrighter),
            Words(UiText.ActionsLedsDimmer, Deed.LightsDimmer),
            Words(UiText.ActionsLedsToggle, Deed.Lights),
            Words(UiText.ActionsNextLedProfile, Deed.Lights)
        }.SelectMany(words => words).GroupBy(pair => pair.Key).ToDictionary(same => same.Key, same => same.First().Value);

        private static readonly List<KeyValuePair<Regex, Deed>> Templates = new[]
        {
            Words(UiText.ActionsDismissPage(Block), Deed.Dismiss),
            Words(UiText.ActionsShowScreen(Screen), Deed.Screen),
            Words(UiText.ActionsHoldScreen(Screen), Deed.Screen),
            Words(UiText.ActionsNextPage(Block), Deed.NextPage),
            Words(UiText.ActionsPreviousPage(Block), Deed.PreviousPage)
        }.SelectMany(words => words).Select(pair => new KeyValuePair<Regex, Deed>(Pattern(pair.Key), pair.Value)).ToList();

        public static Deed Of(string words)
        {
            if (!Known.TryGetValue(words, out var deed)) Known[words] = deed = Guess(words);
            return deed;
        }

        private static Deed Guess(string words)
        {
            foreach (var pair in Templates.Where(pair => pair.Key.IsMatch(words))) return pair.Value;
            return words.IndexOf(PageMark, StringComparison.Ordinal) < 0 ? Deed.NextPage : Deed.Page;
        }

        private static IEnumerable<KeyValuePair<string, Deed>> Words(string own, Deed deed)
        {
            return UiText.InEveryLanguage(own).Select(text => new KeyValuePair<string, Deed>(text, deed));
        }

        private static Regex Pattern(string template)
        {
            var words = Regex.Escape(template).Replace(Regex.Escape(Block), ".*").Replace(Regex.Escape(Screen), ".*");
            return new Regex("^" + words + "$", RegexOptions.CultureInvariant | RegexOptions.Singleline);
        }
    }
}
