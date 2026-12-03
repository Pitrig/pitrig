using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;

namespace Pitrig.SimHub
{
    internal sealed partial class ReleaseCheck
    {
        private const string Endpoint = "https://api.github.com/repos/Pitrig/pitrig/releases/latest";
        private const string Agent = "Pitrig-SimHub/";
        private const int TimeoutMs = 10000;

        private static readonly TimeSpan FirstCheck = TimeSpan.FromSeconds(20);
        private static readonly TimeSpan CheckInterval = TimeSpan.FromMinutes(30);
        private static readonly TimeSpan AnswerLasts = TimeSpan.FromHours(24);

        private readonly object gate = new object();
        private Timer timer;
        private DateTime answeredAt = DateTime.MinValue;
        private volatile string latest;
        private int checking;

        public string Newer
        {
            get
            {
                var found = latest;
                return found != null && FirmwareVersion.IsOlder(PluginVersion.Running, found) ? found : null;
            }
        }

        public void Start()
        {
            var official = false;
            MarkOfficial(ref official);
            if (!official) return;
            lock (gate)
            {
                if (timer == null) timer = new Timer(tick => Check(), null, FirstCheck, CheckInterval);
            }
        }

        private void Check()
        {
            if (DateTime.UtcNow - answeredAt < AnswerLasts) return;
            if (Interlocked.Exchange(ref checking, 1) == 1) return;
            try
            {
                latest = VersionIn(Fetch()) ?? latest;
                answeredAt = DateTime.UtcNow;
            }
            catch (WebException exception) when (exception.Status == WebExceptionStatus.ProtocolError)
            {
                exception.Response?.Close();
                answeredAt = DateTime.UtcNow;
            }
            catch (Exception exception)
            {
                if (PluginLog.FirstTime("release check")) PluginLog.Info("release check failed: " + exception.Message);
            }
            finally
            {
                Interlocked.Exchange(ref checking, 0);
            }
        }

        private static string Fetch()
        {
            var request = (HttpWebRequest)WebRequest.Create(Endpoint);
            request.Accept = "application/vnd.github+json";
            request.UserAgent = Agent + PluginVersion.Running;
            request.Timeout = TimeoutMs;
            request.ReadWriteTimeout = TimeoutMs;
            using (var response = request.GetResponse())
            using (var reader = new StreamReader(response.GetResponseStream() ?? Stream.Null, Encoding.UTF8))
            {
                return reader.ReadToEnd();
            }
        }

        internal static string VersionIn(string json)
        {
            var release = new JavaScriptSerializer().DeserializeObject(json) as Dictionary<string, object>;
            if (release == null || Says(release, "draft") || Says(release, "prerelease")) return null;
            var tag = release.TryGetValue("tag_name", out var value) ? value as string : null;
            return FirmwareVersion.Plain(tag);
        }

        private static bool Says(Dictionary<string, object> release, string key)
        {
            return release.TryGetValue(key, out var value) && value is bool flag && flag;
        }

        static partial void MarkOfficial(ref bool official);
    }
}
