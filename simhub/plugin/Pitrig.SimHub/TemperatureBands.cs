namespace Pitrig.SimHub
{
    internal sealed class TemperatureBands
    {
        public double[] DryTyre { get; } = new double[2];

        public double[] WetTyre { get; } = new double[2];

        public double[] FrontBrake { get; } = new double[2];

        public double[] RearBrake { get; } = new double[2];

        public void Update(PluginSettings settings)
        {
            Fill(DryTyre, settings.DryTyreFrom, settings.DryTyreTo);
            Fill(WetTyre, settings.WetTyreFrom, settings.WetTyreTo);
            Fill(FrontBrake, settings.FrontBrakeFrom, settings.FrontBrakeTo);
            Fill(RearBrake, settings.RearBrakeFrom, settings.RearBrakeTo);
        }

        private static void Fill(double[] window, double from, double to)
        {
            window[0] = from < to ? from : to;
            window[1] = from < to ? to : from;
        }
    }
}
