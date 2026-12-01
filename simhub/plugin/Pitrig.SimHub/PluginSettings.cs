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
