using System;

namespace Pitrig.SimHub
{
    internal sealed partial class BoardSession
    {
        private const double OfferRetryMs = 500;
        private const double OfferReplyMs = 12000;
        private const string OfferReply = ControlProtocol.ControlPrefix + "OK:OFFER";

        private volatile bool offersFirmware;
        private bool offered;
        private bool offerWaits;
        private double offerAt;

        public bool OffersFirmware
        {
            set => offersFirmware = value;
        }

        private bool SendOffer(double now)
        {
            if (offered || !offersFirmware || now < offerAt) return false;
            offered = true;
            offerWaits = true;
            answerBy = now + OfferReplyMs;
            var version = FirmwareVersion.Plain(FirmwareVersion.Expected);
            Append(ControlProtocol.ControlPrefix + "OFFER:" + version + "\n");
            PluginTrace.Event(PortName, $"offered firmware {version} over {Firmware}");
            return true;
        }

        private void HearRefusal(string line)
        {
            if (!offerWaits || !string.Equals(line, BusyReply, StringComparison.Ordinal)) return;
            offered = false;
            offerAt = clock.Elapsed.TotalMilliseconds + OfferRetryMs;
        }
    }
}
