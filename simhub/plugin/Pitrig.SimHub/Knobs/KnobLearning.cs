using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;

namespace Pitrig.SimHub
{
    internal sealed class KnobLearning
    {
        public const int MaximumPositions = 12;
        public const int MinimumPositions = 3;

        private const int TellingPresses = 6;
        private const int LargestGap = 3;
        private const int LongestNumber = 6;

        private readonly List<string> turns = new List<string>();

        public KnobLearning(string knob)
        {
            Knob = knob;
        }

        public string Knob { get; }

        public List<string> Positions { get; private set; } = new List<string>();

        public string Latest => turns.LastOrDefault(Positions.Contains);

        public bool Complete => Positions.Count == MaximumPositions;

        public bool Relative => turns.Count >= TellingPresses && turns.Distinct().Count() < MinimumPositions;

        public bool Taken { get; private set; }

        public void Hear(string input, bool taken)
        {
            Taken = taken;
            if (taken) return;
            var known = turns.Contains(input);
            turns.Add(input);
            if (!known) Positions = Arrange();
        }

        private List<string> Arrange()
        {
            var heard = turns.Distinct().ToList();
            var device = heard.Select(Split).Where(part => part.Value >= 0).GroupBy(part => part.Key)
                .OrderByDescending(group => group.Count()).FirstOrDefault();
            if (device == null) return heard.Take(MaximumPositions).ToList();
            var run = Longest(device.Select(part => part.Value).OrderBy(number => number).ToList());
            var last = Math.Min(run.Last(), run.First() + MaximumPositions - 1);
            return Enumerable.Range(run.First(), last - run.First() + 1)
                .Select(number => device.Key + number.ToString(CultureInfo.InvariantCulture)).ToList();
        }

        private static List<int> Longest(List<int> numbers)
        {
            var runs = new List<List<int>>();
            foreach (var number in numbers)
            {
                if (runs.Count == 0 || number - runs.Last().Last() > LargestGap) runs.Add(new List<int>());
                runs.Last().Add(number);
            }
            return runs.OrderByDescending(run => run.Count).First();
        }

        private static KeyValuePair<string, int> Split(string input)
        {
            var start = input.Length;
            while (start > 0 && input[start - 1] >= '0' && input[start - 1] <= '9') start -= 1;
            var digits = input.Length - start;
            var plain = digits > 0 && digits <= LongestNumber && (digits == 1 || input[start] != '0');
            return new KeyValuePair<string, int>(plain ? input.Substring(0, start) : input,
                plain ? int.Parse(input.Substring(start), CultureInfo.InvariantCulture) : -1);
        }
    }
}
