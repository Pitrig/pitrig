using System;
using System.Collections.Generic;
using System.Text;
using System.Text.RegularExpressions;

namespace Pitrig.SimHub
{
    internal static class ReportText
    {
        private const string Indent = "  ";

        public static string Plain(Dictionary<string, object> body)
        {
            var lines = new List<string>
            {
                "Pitrig problem report",
                "Source: " + body["source"] + " " + body["version"],
                "System: " + body["os"] + ", language " + body["language"],
                "Reason: " + body["reason"],
                "Game: " + (string.IsNullOrEmpty(body["game"] as string) ? "-" : body["game"]),
                string.Empty,
                "What happened:",
                body["description"] as string
            };
            if (!string.IsNullOrEmpty(body["steps"] as string)) lines.AddRange(new[] { string.Empty, "Steps:", body["steps"] as string });
            if (!string.IsNullOrEmpty(body["contact"] as string)) lines.AddRange(new[] { string.Empty, "Contact: " + body["contact"] });
            lines.AddRange(new[] { string.Empty, "Details:", Pretty(ReportBody.Json(body["details"])) });
            return string.Join("\n", lines).Replace("\r\n", "\n").Replace("\n", Environment.NewLine);
        }

        public static string Pretty(string json)
        {
            var text = new StringBuilder(json.Length * 2);
            var depth = 0;
            var quoted = false;
            var escaped = false;
            foreach (var character in json)
            {
                if (quoted)
                {
                    text.Append(character);
                    if (escaped) escaped = false;
                    else if (character == '\\') escaped = true;
                    else if (character == '"') quoted = false;
                    continue;
                }
                switch (character)
                {
                    case '"':
                        quoted = true;
                        text.Append(character);
                        break;
                    case '{':
                    case '[':
                        depth += 1;
                        text.Append(character);
                        Line(text, depth);
                        break;
                    case '}':
                    case ']':
                        depth -= 1;
                        Line(text, depth);
                        text.Append(character);
                        break;
                    case ',':
                        text.Append(character);
                        Line(text, depth);
                        break;
                    case ':':
                        text.Append(": ");
                        break;
                    default:
                        text.Append(character);
                        break;
                }
            }
            return Collapse(text.ToString());
        }

        private static void Line(StringBuilder text, int depth)
        {
            text.Append('\n');
            for (var level = 0; level < depth; level += 1) text.Append(Indent);
        }

        private static string Collapse(string text)
        {
            return Regex.Replace(text, @"([\[{])\n\s*([\]}])", "$1$2");
        }
    }
}
