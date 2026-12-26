using System;
using System.Collections.Generic;

namespace Pitrig.SimHub
{
    internal sealed class ProfileChoices
    {
        public const char Separator = '\t';

        private const string Section = "led_profiles";
        private const int Nothing = 0;

        public static readonly ProfileChoices None = new ProfileChoices(Nothing);

        private readonly Dictionary<string, int> numbers = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
        private readonly int fallback;

        public ProfileChoices(int fallback)
        {
            this.fallback = fallback;
        }

        public static ProfileChoices Read(Dictionary<string, object> modules)
        {
            if (modules == null) return null;
            var section = JsonParts.Child(modules, Section);
            if (section == null) return None;
            var choices = new ProfileChoices(JsonParts.Number(section, "fallback", 1));
            foreach (var item in JsonParts.Items(section, "choices"))
            {
                var row = item as Dictionary<string, object>;
                choices.Add(JsonParts.Text(row, "game"), JsonParts.Text(row, "car"), JsonParts.Number(row, "profile", 1));
            }
            return choices;
        }

        public void Add(string game, string car, int profile)
        {
            var key = Key(game, car);
            if (string.IsNullOrEmpty(game) || profile <= Nothing || numbers.ContainsKey(key)) return;
            numbers.Add(key, profile);
        }

        public int Of(string game, string car)
        {
            if (!string.IsNullOrEmpty(car) && numbers.TryGetValue(Key(game, car), out var own)) return own;
            return numbers.TryGetValue(Key(game, string.Empty), out var shared) ? shared : fallback;
        }

        private static string Key(string game, string car)
        {
            return game + Separator + car;
        }
    }
}
