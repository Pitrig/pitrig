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

        public double DryTyreFrom { get; set; } = TelemetryCatalog.ParameterDryTyreFrom;

        public double DryTyreTo { get; set; } = TelemetryCatalog.ParameterDryTyreTo;

        public double WetTyreFrom { get; set; } = TelemetryCatalog.ParameterWetTyreFrom;

        public double WetTyreTo { get; set; } = TelemetryCatalog.ParameterWetTyreTo;

        public double FrontBrakeFrom { get; set; } = TelemetryCatalog.ParameterFrontBrakeFrom;

        public double FrontBrakeTo { get; set; } = TelemetryCatalog.ParameterFrontBrakeTo;

        public double RearBrakeFrom { get; set; } = TelemetryCatalog.ParameterRearBrakeFrom;

        public double RearBrakeTo { get; set; } = TelemetryCatalog.ParameterRearBrakeTo;

        public List<KnownPort> KnownPorts { get; set; } = new List<KnownPort>();

        public List<string> ForeignPorts { get; set; } = new List<string>();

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
                DryTyreFrom = DryTyreFrom,
                DryTyreTo = DryTyreTo,
                WetTyreFrom = WetTyreFrom,
                WetTyreTo = WetTyreTo,
                FrontBrakeFrom = FrontBrakeFrom,
                FrontBrakeTo = FrontBrakeTo,
                RearBrakeFrom = RearBrakeFrom,
                RearBrakeTo = RearBrakeTo,
                KnownPorts = KnownPorts,
                ForeignPorts = ForeignPorts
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
