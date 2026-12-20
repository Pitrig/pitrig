using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web.Script.Serialization;

namespace Pitrig.SimHub
{
    internal enum ReportOutcome
    {
        Sent,
        RateLimited,
        TooLarge,
        Failed
    }

    internal sealed class ReportAnswer
    {
        public ReportAnswer(ReportOutcome outcome, string code = null)
        {
            Outcome = outcome;
            Code = code;
        }

        public ReportOutcome Outcome { get; }

        public string Code { get; }
    }

    internal static class ReportSender
    {
        private const string DefaultEndpoint = "https://www.pitrig.com/api/report";
        private const string EndpointOverride = "PITRIG_REPORT_URL";
        private const string Agent = "Pitrig-SimHub/";
        private const int TimeoutMs = 30000;
        private const int Created = 201;
        private const int TooLarge = 413;
        private const int TooMany = 429;

        private static readonly Regex Code = new Regex("^R-[23456789A-HJ-NP-Z]{5}$", RegexOptions.CultureInvariant);

        public static string Endpoint()
        {
            var chosen = Environment.GetEnvironmentVariable(EndpointOverride);
            if (chosen != null) return chosen.Length > 0 ? chosen : null;
            return UsageReporter.OfficialBuild() ? DefaultEndpoint : null;
        }

        public static ReportAnswer Send(string endpoint, string json)
        {
            try
            {
                if (!(WebRequest.Create(endpoint) is HttpWebRequest request)) return new ReportAnswer(ReportOutcome.Failed);
                using (new Timer(state => request.Abort(), null, TimeoutMs, Timeout.Infinite))
                {
                    return Post(request, json);
                }
            }
            catch (WebException exception) when (exception.Response is HttpWebResponse response)
            {
                using (response) return Answer(response);
            }
            catch (Exception exception) when (exception is WebException || exception is IOException ||
                                              exception is UriFormatException || exception is NotSupportedException ||
                                              exception is InvalidOperationException ||
                                              exception is System.Security.SecurityException)
            {
                return new ReportAnswer(ReportOutcome.Failed);
            }
        }

        private static ReportAnswer Post(HttpWebRequest request, string json)
        {
            request.Method = "POST";
            request.ContentType = "application/json";
            request.UserAgent = Agent + PluginVersion.Running;
            request.Timeout = TimeoutMs;
            request.ReadWriteTimeout = TimeoutMs;
            var bytes = Encoding.UTF8.GetBytes(json);
            request.ContentLength = bytes.Length;
            using (var stream = request.GetRequestStream()) stream.Write(bytes, 0, bytes.Length);
            using (var response = (HttpWebResponse)request.GetResponse()) return Answer(response);
        }

        private static ReportAnswer Answer(HttpWebResponse response)
        {
            switch ((int)response.StatusCode)
            {
                case Created:
                    var code = CodeOf(response);
                    return code == null ? new ReportAnswer(ReportOutcome.Failed) : new ReportAnswer(ReportOutcome.Sent, code);
                case TooMany:
                    return new ReportAnswer(ReportOutcome.RateLimited);
                case TooLarge:
                    return new ReportAnswer(ReportOutcome.TooLarge);
                default:
                    return new ReportAnswer(ReportOutcome.Failed);
            }
        }

        private static string CodeOf(HttpWebResponse response)
        {
            try
            {
                using (var stream = response.GetResponseStream())
                using (var reader = new StreamReader(stream ?? Stream.Null, Encoding.UTF8))
                {
                    var answer = new JavaScriptSerializer().DeserializeObject(reader.ReadToEnd()) as Dictionary<string, object>;
                    return answer != null && answer.TryGetValue("code", out var value) && value is string code &&
                           Code.IsMatch(code)
                        ? code
                        : null;
                }
            }
            catch (Exception exception) when (exception is IOException || exception is ArgumentException ||
                                              exception is InvalidOperationException || exception is WebException)
            {
                return null;
            }
        }
    }
}
