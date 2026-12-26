namespace Pitrig.SimHub
{
    internal static class IracingFlags
    {
        public const int Red = 4;
        public const int Debris = 6;
        public const int OneToGreen = 9;
        public const int Caution = 14;
        public const int CautionWaving = 15;
        public const int Black = 16;
        public const int Disqualified = 17;
        public const int Furled = 19;
        public const int StartReady = 29;
        public const int StartSet = 30;
        public const int StartGo = 31;
        private const string SessionFlags = "DataCorePlugin.GameRawData.Telemetry.SessionFlags";

        public static long? Read(TelemetryState state)
        {
            return Computed.Number(state.Manager.GetPropertyValue(SessionFlags)) is double raw ? (long)raw : (long?)null;
        }

        public static bool? Shown(TelemetryState state, int bit)
        {
            return Read(state) is long bits ? Has(bits, bit) : (bool?)null;
        }

        public static bool Has(long? bits, int bit)
        {
            return bits.HasValue && ((bits.Value >> bit) & 1) == 1;
        }
    }
}
