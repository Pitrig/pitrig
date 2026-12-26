using System;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using SimHub.Plugins;

namespace Pitrig.SimHub
{
    internal sealed partial class ConfiguratorLink
    {
        private const double OwnCheckMs = 200;
        private const int ProblemLimit = 200;
        private const string OwnMarker = ControlProtocol.PluginPrefix + "OWN\n";
        private const string FoundMarker = ControlProtocol.PluginPrefix + "FOUND\n";

        private readonly PropertySearch search = new PropertySearch();
        private volatile OwnFieldSet own;
        private string ownReport;
        private double ownCheckAt;
        private double ownReportAt;

        public void AnswerOwn(PluginManager manager, OwnReadings readings)
        {
            var now = clock.Elapsed.TotalMilliseconds;
            var set = own;
            if (set == null || !Ready) return;
            SendPages(FoundMarker, search.Answer(manager, readings.Names, now));
            if (now < ownCheckAt) return;
            ownCheckAt = now + OwnCheckMs;
            var rows = set.Fields.Select(field => field.Id + "=" + Shortened(readings.Problem(field))).ToList();
            var report = string.Join("\n", rows);
            if (report == ownReport && now < ownReportAt) return;
            ownReport = report;
            ownReportAt = now + StatusIntervalMs;
            SendPages(OwnMarker, LinkPages.Of(string.Empty, rows));
        }

        private void SendPages(string marker, IEnumerable<string> pages)
        {
            foreach (var page in pages)
            {
                IPEndPoint destination;
                lock (gate) destination = Live() ? subscriber : null;
                if (destination == null) return;
                SendText(marker + page, destination);
            }
        }

        private static string Shortened(string problem)
        {
            if (problem == null) return string.Empty;
            var line = problem.Replace('\r', ' ').Replace('\n', ' ');
            return line.Length > ProblemLimit ? line.Substring(0, ProblemLimit) : line;
        }
    }
}
