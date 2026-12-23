using System;

namespace Pitrig.SimHub
{
    internal sealed partial class BoardSession
    {
        private const double OfferRetryMs = 500;

        private volatile bool offersFirmware;
        private bool offered;
        private double offerAt;

        public bool OffersFirmware
        {
            set => offersFirmware = value;
        }

        private void SendOffer(double now)
        {
            if (offered || !offersFirmware || now < offerAt) return;
            offered = true;
            var version = FirmwareVersion.Plain(FirmwareVersion.Expected);
            Append(ControlProtocol.ControlPrefix + "OFFER:" + version + "\n");
            PluginTrace.Event(PortName, $"offered firmware {version} over {Firmware}");
        }

        private void HearOfferReply(string line, double now)
        {
            if (!string.Equals(line, BusyReply, StringComparison.Ordinal)) return;
            offered = false;
            offerAt = now + OfferRetryMs;
        }
    }
}
