namespace Pitrig.SimHub
{
    internal sealed class ReportRequest
    {
        public string Reason { get; set; } = ReportReasons.Other;

        public string Game { get; set; } = string.Empty;

        public string Description { get; set; } = string.Empty;

        public string Steps { get; set; } = string.Empty;

        public string Contact { get; set; } = string.Empty;

        public bool Plugin { get; set; } = true;

        public bool Board { get; set; } = true;

        public bool Car { get; set; } = true;

        public bool Messages { get; set; } = true;
    }

    internal static class ReportReasons
    {
        public const string Other = "other";

        public static readonly string[] Codes =
        {
            "connection", "dashboard", "game_data", "update", "configurator", "plugin", "modules", "idea", Other
        };

        public static string Label(string code)
        {
            switch (code)
            {
                case "connection":
                    return UiText.ReportReasonsConnection;
                case "dashboard":
                    return UiText.ReportReasonsDashboard;
                case "game_data":
                    return UiText.ReportReasonsGameData;
                case "update":
                    return UiText.ReportReasonsUpdate;
                case "configurator":
                    return UiText.ReportReasonsConfigurator;
                case "plugin":
                    return UiText.ReportReasonsPlugin;
                case "modules":
                    return UiText.ReportReasonsModules;
                case "idea":
                    return UiText.ReportReasonsIdea;
                default:
                    return UiText.ReportReasonsOther;
            }
        }
    }
}
