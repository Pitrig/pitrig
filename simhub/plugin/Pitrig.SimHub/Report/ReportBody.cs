using System.Collections.Generic;
using System.Text;
using System.Web.Script.Serialization;

namespace Pitrig.SimHub
{
    internal static class ReportBody
    {
        public const int DescriptionLimit = 5000;
        public const int StepsLimit = 5000;
        public const int ContactLimit = 254;

        private const string Source = "plugin";
        private const int VersionLimit = 32;
        private const int OsLimit = 64;
        private const int LanguageLimit = 8;
        private const int GameLimit = 64;
        private const int JsonLimit = 4 * 1024 * 1024;
        private const int DetailsLimit = 65536;
        private const string Errors = "errors";

        public static Dictionary<string, object> Build(ReportRequest request, PitrigPlugin owner)
        {
            var hub = owner.Hub;
            var details = new Dictionary<string, object>();
            var plugin = new Dictionary<string, object>();
            if (request.Plugin)
            {
                details["app"] = ReportFacts.App();
                ReportFacts.AddPlugin(plugin, owner);
            }
            if (request.Board) details["board"] = ReportFacts.Board(plugin, hub);
            if (request.Car) ReportFacts.AddCar(plugin, hub);
            if (plugin.Count > 0) details["plugin"] = plugin;
            if (request.Messages) details[Errors] = PluginLog.RecentProblems();
            return new Dictionary<string, object>
            {
                ["source"] = Source,
                ["version"] = Cut(PluginVersion.Running, VersionLimit),
                ["os"] = Cut(ReportFacts.OperatingSystem, OsLimit),
                ["language"] = Cut(UiText.LanguageCode, LanguageLimit),
                ["reason"] = request.Reason,
                ["game"] = Cut(request.Game, GameLimit),
                ["description"] = Text(request.Description, DescriptionLimit),
                ["steps"] = Text(request.Steps, StepsLimit),
                ["contact"] = Cut((request.Contact ?? string.Empty).Trim(), ContactLimit),
                ["details"] = Fit((Dictionary<string, object>)HomeFolder.StripAll(details)),
                ["configuration"] = null,
                ["picture"] = null
            };
        }

        public static bool Ready(ReportRequest request)
        {
            return !string.IsNullOrWhiteSpace(request.Description);
        }

        public static string Json(object value)
        {
            return new JavaScriptSerializer { MaxJsonLength = JsonLimit }.Serialize(value);
        }

        private static Dictionary<string, object> Fit(Dictionary<string, object> details)
        {
            if (!(details.TryGetValue(Errors, out var found) && found is List<object> errors)) return details;
            while (errors.Count > 0 && Encoding.UTF8.GetByteCount(Json(details)) > DetailsLimit) errors.RemoveAt(0);
            return details;
        }

        private static string Text(string value, int limit)
        {
            return Cut(HomeFolder.Strip((value ?? string.Empty).Trim()), limit);
        }

        public static string Cut(string value, int limit)
        {
            if (string.IsNullOrEmpty(value)) return string.Empty;
            if (value.Length <= limit) return value;
            var end = char.IsHighSurrogate(value[limit - 1]) ? limit - 1 : limit;
            return value.Substring(0, end);
        }
    }
}
