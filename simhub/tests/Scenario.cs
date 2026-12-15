using System;
using System.Globalization;

namespace Pitrig.SimHub.Tests
{
    internal sealed class Scenario
    {
        public Scenario(string name, Action run)
        {
            Name = name;
            Run = run;
        }

        public string Name { get; }

        public Action Run { get; }
    }

    internal sealed class ScenarioFailure : Exception
    {
        public ScenarioFailure(string message) : base(message)
        {
        }
    }

    internal static class Check
    {
        public static void Near(double? actual, double expected, double tolerance, string what)
        {
            if (actual != null && Math.Abs(actual.Value - expected) <= tolerance) return;
            throw new ScenarioFailure(what + ": expected " + Shown(expected) + ", got " + Shown(actual));
        }

        public static void Empty(object actual, string what)
        {
            if (actual == null) return;
            throw new ScenarioFailure(what + ": expected nothing, got " + Shown(actual));
        }

        public static string Shown(object value)
        {
            switch (value)
            {
                case null:
                    return "nothing";
                case double number:
                    return number.ToString("0.###", CultureInfo.InvariantCulture);
                default:
                    return Convert.ToString(value, CultureInfo.InvariantCulture);
            }
        }
    }
}
