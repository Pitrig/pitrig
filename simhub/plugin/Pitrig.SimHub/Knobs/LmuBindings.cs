using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;

namespace Pitrig.SimHub
{
    internal sealed class LmuBindings : GameBindings
    {
        private const string Game = "Le Mans Ultimate";
        private const string Bindings = @"UserData\player\keyboard.json";
        private const string Inputs = "Input";
        private const string Entry = "\r\n    \"{0}\": {1},";

        private static readonly Regex InputsStart = new Regex("\"" + Inputs + "\"\\s*:\\s*\\{(?=\\s*\")", RegexOptions.CultureInvariant);

        private static readonly Dictionary<string, string[]> Names = new Dictionary<string, string[]>
        {
            { CarSetting.Tc, new[] { "Traction Control Up", "Traction Control Down" } },
            { CarSetting.TcCut, new[] { "Traction Control 2 Up", "Traction Control 2 Down" } },
            { CarSetting.TcSlip, new[] { "Traction Control Slip Angle Up", "Traction Control Slip Angle Down" } },
            { CarSetting.Abs, new[] { "Antilock Brake System Up", "Antilock Brake System Down" } },
            { CarSetting.BrakeBias, new[] { "Bias Forward", "Bias Rearward" } },
            { CarSetting.BrakeMigration, new[] { "Brake Migration Forward", "Brake Migration Rearward" } },
            { CarSetting.EngineMap, new[] { "Increment Motor Map", "Decrement Motor Map" } },
            { CarSetting.FrontBar, new[] { "Inc Front ARB", "Dec Front ARB" } },
            { CarSetting.RearBar, new[] { "Inc Rear ARB", "Dec Rear ARB" } }
        };

        public LmuBindings() : base(Names)
        {
        }

        protected override string FindFile()
        {
            return SteamGames.Folders(Game).Select(folder => Path.Combine(folder, Bindings)).Where(File.Exists)
                .OrderByDescending(File.GetLastWriteTimeUtc).FirstOrDefault();
        }

        protected override Func<string, int> Keys(string text)
        {
            var codes = Codes(text);
            return name => codes.TryGetValue(name, out var code) ? KeyCodes.FromDirectInput(code) : 0;
        }

        protected override bool Uses(string text, int key)
        {
            return Codes(text).ContainsValue(KeyCodes.ToDirectInput(key));
        }

        protected override string Assign(string text, string name, int key)
        {
            var code = KeyCodes.ToDirectInput(key).ToString(CultureInfo.InvariantCulture);
            var present = new Regex("(\"" + Regex.Escape(name) + "\"\\s*:\\s*)-?\\d+", RegexOptions.CultureInvariant);
            if (present.IsMatch(text)) return present.Replace(text, "${1}" + code);
            var start = InputsStart.Match(text);
            if (!start.Success) throw new InvalidOperationException("the file has no " + Inputs + " section");
            return text.Insert(start.Index + start.Length, string.Format(CultureInfo.InvariantCulture, Entry, name, code));
        }

        private static Dictionary<string, int> Codes(string text)
        {
            var root = new JavaScriptSerializer().DeserializeObject(text) as Dictionary<string, object>;
            var none = new Dictionary<string, int>();
            if (root == null || !root.TryGetValue(Inputs, out var section)) return none;
            return section is Dictionary<string, object> inputs
                ? inputs.Where(pair => pair.Value is int).ToDictionary(pair => pair.Key, pair => (int)pair.Value)
                : none;
        }
    }
}
