using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;

namespace Pitrig.SimHub
{
    internal static class HomeFolder
    {
        private const string Home = "~";

        private static readonly Regex Pattern = Build(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile));

        public static string Strip(string text)
        {
            return Pattern == null || string.IsNullOrEmpty(text) ? text : Pattern.Replace(text, Home);
        }

        public static object StripAll(object value)
        {
            switch (value)
            {
                case string text:
                    return Strip(text);
                case Dictionary<string, object> map:
                    return map.ToDictionary(pair => pair.Key, pair => StripAll(pair.Value));
                case IList list:
                    return list.Cast<object>().Select(StripAll).ToList();
                default:
                    return value;
            }
        }

        private static Regex Build(string home)
        {
            var trimmed = (home ?? string.Empty).TrimEnd('\\', '/');
            if (trimmed.Length < 2) return null;
            var forms = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
            {
                trimmed,
                trimmed.Replace('\\', '/'),
                trimmed.Replace("\\", "\\\\")
            };
            if (Uri.TryCreate(trimmed, UriKind.Absolute, out var address) && address.IsFile) forms.Add(address.AbsolutePath);
            var escaped = forms.OrderByDescending(form => form.Length).Select(Regex.Escape);
            return new Regex("(?:" + string.Join("|", escaped) + @")(?=[\\/]|$|[^\w.-])",
                RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);
        }
    }
}
