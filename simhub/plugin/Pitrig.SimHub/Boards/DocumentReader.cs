using System;
using System.Linq;

namespace Pitrig.SimHub
{
    internal sealed class DocumentReader
    {
        private const double RetryMs = 20;
        private const double ReplyTimeoutMs = 5000;
        private const double DeadlineMs = 15000;
        private const string ReplyPrefix = ControlProtocol.ControlPrefix + "OK:CONFIG:";
        private const string BusyReply = ControlProtocol.ControlPrefix + "ERR:busy";
        private const string UnknownDocument = ControlProtocol.ControlPrefix + "ERR:unknown_document";
        private const string ErrorReply = ControlProtocol.ControlPrefix + "ERR:";
        private const string Modules = "modules";
        private const string Dashboard = "dashboard";

        private static readonly string[] Everything = { Dashboard, Modules };
        private static readonly string[] ModulesOnly = { Modules };

        private readonly string[] names;
        private readonly string[] documents;
        private readonly FieldBoards catalog;
        private readonly double startedAt;
        private int current;
        private bool refused;
        private double sentAt = double.NaN;
        private double sendAt;

        public DocumentReader(double now, bool withDashboard, FieldBoards catalog)
        {
            names = withDashboard ? Everything : ModulesOnly;
            this.catalog = catalog;
            documents = new string[names.Length];
            startedAt = now;
            sendAt = now;
        }

        public bool Done => current == names.Length;

        public int BusyRetries { get; private set; }

        public int Bytes => documents.Sum(document => document?.Length ?? 0);

        public int[] Fields => Subscription.Of(catalog, documents);

        public InputMapping Mapping => InputMapping.Parse(Document(Modules), Document(Dashboard));

        private string Document(string name)
        {
            var index = Array.IndexOf(names, name);
            return index < 0 ? null : documents[index];
        }

        public double Elapsed(double now)
        {
            return now - startedAt;
        }

        public bool Failed(double now)
        {
            return !Done && (refused || now - startedAt > DeadlineMs);
        }

        public string Due(double now)
        {
            if (Done || now < sendAt) return null;
            if (!double.IsNaN(sentAt) && now - sentAt < ReplyTimeoutMs) return null;
            sentAt = now;
            return ControlProtocol.ControlPrefix + "GET:" + names[current] + "\n";
        }

        public void Accept(string line, double now)
        {
            if (Done || double.IsNaN(sentAt)) return;
            var prefix = ReplyPrefix + names[current] + ":";
            if (line.StartsWith(prefix, StringComparison.Ordinal))
            {
                Next(line.Substring(prefix.Length), now);
            }
            else if (string.Equals(line, UnknownDocument, StringComparison.Ordinal))
            {
                Next(string.Empty, now);
            }
            else if (string.Equals(line, BusyReply, StringComparison.Ordinal))
            {
                BusyRetries += 1;
                sentAt = double.NaN;
                sendAt = now + RetryMs;
            }
            else if (line.StartsWith(ErrorReply, StringComparison.Ordinal))
            {
                refused = true;
            }
        }

        private void Next(string document, double now)
        {
            documents[current] = document;
            current += 1;
            sentAt = double.NaN;
            sendAt = now;
        }
    }
}
