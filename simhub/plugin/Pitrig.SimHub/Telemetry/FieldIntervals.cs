namespace Pitrig.SimHub
{
    internal static class FieldIntervals
    {
        private const double ChangesMs = 100;
        private const double SecondMs = 1000;

        public static double Of(FieldRate rate)
        {
            switch (rate)
            {
                case FieldRate.Fast:
                    return SecondMs / TelemetryCatalog.FastHertz;
                case FieldRate.Normal:
                    return SecondMs / TelemetryCatalog.NormalHertz;
                case FieldRate.Slow:
                    return SecondMs / TelemetryCatalog.SlowHertz;
                default:
                    return ChangesMs;
            }
        }
    }
}
