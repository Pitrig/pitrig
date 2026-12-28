using System;

namespace Pitrig.SimHub
{
    internal sealed partial class BoardSession
    {
        private const double AskAgainMs = 1000;
        private const double AnsweredMs = 5000;

        private bool safeMode;
        private bool spokeUp;
        private double askAt;
        private double answerBy;
        private string boot;

        public string ChipId { get; private set; } = string.Empty;

        private void Learn(BoardInfo info)
        {
            Board = info.Board;
            Firmware = info.Firmware;
            ChipId = info.ChipId;
            UnreadSettings = info.UnreadSettings;
            catalog = info.Catalog;
            safeMode = info.SafeMode;
            spokeUp = !info.Whole;
            askAt = clock.Elapsed.TotalMilliseconds + AnsweredMs;
            var restarted = boot != null && info.Boot != null && info.Boot != boot;
            boot = info.Boot ?? boot;
            if (safeMode || restarted) DropHanded();
        }

        private void DropHanded()
        {
            if (handedFields == null) return;
            handedFields = null;
            documents = new DocumentReader(clock.Elapsed.TotalMilliseconds, true, catalog);
        }

        private void Idle()
        {
            SetState(BoardState.SafeMode);
            while (!stopping && safeMode)
            {
                wake.WaitOne(IdleMs);
                if (stopping) return;
                Watch(clock.Elapsed.TotalMilliseconds);
                Flush();
            }
        }

        private void Watch(double now)
        {
            var wasSafe = safeMode;
            foreach (var line in ReadLines()) Hear(line);
            var readsAgain = !safeMode && documents != null;
            if (safeMode != wasSafe || readsAgain || now < answerBy) return;
            offerWaits = false;
            if (!safeMode && !spokeUp && SendOffer(now)) return;
            if (now < askAt || (!safeMode && !spokeUp)) return;
            askAt = now + AskAgainMs;
            answerBy = now + ReplyTimeoutMs;
            Append(InfoRequest);
            PluginTrace.Event(PortName, "asked who the board is");
        }

        private void Hear(string line)
        {
            if (line.StartsWith(InfoReply, StringComparison.Ordinal))
            {
                var info = BoardInfo.Parse(line.Substring(InfoReply.Length));
                if (info.Whole) Learn(info);
            }
            else if (line.StartsWith(ErrorReply, StringComparison.Ordinal))
            {
                HearRefusal(line);
            }
            else if (!string.Equals(line, OfferReply, StringComparison.Ordinal))
            {
                return;
            }
            answerBy = 0;
        }
    }
}
