using System.Collections.Generic;

namespace Pitrig.SimHub
{
    public class PluginSettings
    {
        public int Port { get; set; } = TelemetryCatalog.LinkSourcePort;

        public bool Enabled { get; set; } = true;

        public double FuelMargin { get; set; } = TelemetryCatalog.ParameterFuelMargin;

        public double FuelMarginLaps { get; set; } = TelemetryCatalog.ParameterFuelMarginLaps;

        public int AverageLaps { get; set; } = (int)TelemetryCatalog.ParameterAverageLaps;

        public bool TeamLinq { get; set; }

        public double DryTyreCold { get; set; } = TelemetryCatalog.ParameterDryTyreCold;

        public double DryTyreBest { get; set; } = TelemetryCatalog.ParameterDryTyreBest;

        public double DryTyreHot { get; set; } = TelemetryCatalog.ParameterDryTyreHot;

        public double WetTyreCold { get; set; } = TelemetryCatalog.ParameterWetTyreCold;

        public double WetTyreBest { get; set; } = TelemetryCatalog.ParameterWetTyreBest;

        public double WetTyreHot { get; set; } = TelemetryCatalog.ParameterWetTyreHot;

        public double BrakeCold { get; set; } = TelemetryCatalog.ParameterBrakeCold;

        public double BrakeBest { get; set; } = TelemetryCatalog.ParameterBrakeBest;

        public double BrakeHot { get; set; } = TelemetryCatalog.ParameterBrakeHot;

        public List<KnownPort> KnownPorts { get; set; } = new List<KnownPort>();

        public PluginSettings Copy()
        {
            return new PluginSettings
            {
                Port = Port,
                Enabled = Enabled,
                FuelMargin = FuelMargin,
                FuelMarginLaps = FuelMarginLaps,
                AverageLaps = AverageLaps,
                TeamLinq = TeamLinq,
                DryTyreCold = DryTyreCold,
                DryTyreBest = DryTyreBest,
                DryTyreHot = DryTyreHot,
                WetTyreCold = WetTyreCold,
                WetTyreBest = WetTyreBest,
                WetTyreHot = WetTyreHot,
                BrakeCold = BrakeCold,
                BrakeBest = BrakeBest,
                BrakeHot = BrakeHot,
                KnownPorts = KnownPorts
            };
        }
    }

    public class KnownPort
    {
        public string Name { get; set; }

        public int BaudRate { get; set; }

        public int SilentRuns { get; set; }
    }
}
