using System;

namespace Pitrig.SimHub
{
    internal sealed class TemperatureBands
    {
        public double[] DryTyre { get; } = new double[3];

        public double[] WetTyre { get; } = new double[3];

        public double[] Brake { get; } = new double[3];

        public void Update(PluginSettings settings)
        {
            Fill(DryTyre, settings.DryTyreCold, settings.DryTyreBest, settings.DryTyreHot);
            Fill(WetTyre, settings.WetTyreCold, settings.WetTyreBest, settings.WetTyreHot);
            Fill(Brake, settings.BrakeCold, settings.BrakeBest, settings.BrakeHot);
        }

        private static void Fill(double[] band, double cold, double best, double hot)
        {
            band[0] = cold;
            band[1] = best;
            band[2] = hot;
            Array.Sort(band);
        }
    }
}
