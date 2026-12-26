using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;

namespace Pitrig.SimHub
{
    internal sealed class AcBindings : GameBindings
    {
        private const string Key = "KEY";
        private const string Modifier = "KEY_MODIFICATOR";
        private const string Hex = "0x";
        private const string LineEnd = "\r\n";

        private static readonly Dictionary<string, string[]> Sections = new Dictionary<string, string[]>
        {
            { CarSetting.Tc, new[] { "TCUP", "TCDN" } },
            { CarSetting.Tc2, new[] { "__EXT_TC2_UP", "__EXT_TC2_DOWN" } },
            { CarSetting.Abs, new[] { "ABSUP", "ABSDN" } },
            { CarSetting.BrakeBias, new[] { "BALANCEUP", "BALANCEDN" } },
            { CarSetting.EngineBrake, new[] { "ENGINE_BRAKE_UP", "ENGINE_BRAKE_DN" } },
            { CarSetting.ErsDeploy, new[] { "MGUK_DELIVERY_UP", "MGUK_DELIVERY_DN" } },
            { CarSetting.ErsRecovery, new[] { "MGUK_RECOVERY_UP", "MGUK_RECOVERY_DN" } }
        };

        public AcBindings() : base(Sections)
        {
        }

        protected override string FindFile()
        {
            var path = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments), "Assetto Corsa", "cfg",
                "controls.ini");
            return File.Exists(path) ? path : null;
        }

        protected override Func<string, int> Keys(string text)
        {
            var lines = Lines(text);
            return section => Number(ValueOf(lines, section, Modifier)) > 0 ? 0 : Number(ValueOf(lines, section, Key));
        }

        protected override bool Uses(string text, int key)
        {
            return Lines(text).Any(line => NameOf(line) == Key && Number(line) == key);
        }

        protected override string Assign(string text, string section, int key)
        {
            var lines = Lines(text).ToList();
            var start = lines.FindIndex(line => IsHeader(line, section));
            if (start < 0)
            {
                start = lines.Count;
                lines.Add("[" + section + "]");
            }
            var end = start + 1;
            while (end < lines.Count && !lines[end].TrimStart().StartsWith("[", StringComparison.Ordinal)) end += 1;
            for (var index = end - 1; index > start; index -= 1)
            {
                if (NameOf(lines[index]) == Key || NameOf(lines[index]) == Modifier) lines.RemoveAt(index);
            }
            lines.Insert(start + 1, Key + "=" + Hex + key.ToString("X2", CultureInfo.InvariantCulture));
            return string.Join(LineEnd, lines);
        }

        private static string[] Lines(string text)
        {
            return text.Split('\n').Select(line => line.TrimEnd('\r')).ToArray();
        }

        private static string ValueOf(string[] lines, string section, string name)
        {
            return lines.SkipWhile(line => !IsHeader(line, section)).Skip(1)
                .TakeWhile(line => !line.TrimStart().StartsWith("[", StringComparison.Ordinal))
                .FirstOrDefault(line => NameOf(line) == name);
        }

        private static bool IsHeader(string line, string section)
        {
            return string.Equals(line.Trim(), "[" + section + "]", StringComparison.OrdinalIgnoreCase);
        }

        private static string NameOf(string line)
        {
            var equals = line.IndexOf('=');
            return equals < 0 ? null : line.Substring(0, equals).Trim().ToUpperInvariant();
        }

        private static int Number(string line)
        {
            if (line == null) return 0;
            var text = line.Substring(line.IndexOf('=') + 1).Split(';')[0].Trim();
            var hex = text.StartsWith(Hex, StringComparison.OrdinalIgnoreCase);
            var style = hex ? NumberStyles.AllowHexSpecifier : NumberStyles.AllowLeadingSign;
            return int.TryParse(hex ? text.Substring(Hex.Length) : text, style, CultureInfo.InvariantCulture, out var number) && number > 0
                ? number
                : 0;
        }
    }
}
