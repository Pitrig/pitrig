namespace Pitrig.SimHub
{
    internal sealed class StartLights
    {
        private const string RaceRoomLights = "DataCorePlugin.GameRawData.StartLights";
        private const string SimHubLights = "DataCorePlugin.GameData.NewData.StartLights";
        private const int RaceRoomReds = 5;
        private const int Off = 0;
        private const int Ready = 1;
        private const int Set = 2;
        private const int Go = 3;
        private const double GoMs = 5000;

        private double? last;
        private double? goneAt;

        public double? Code { get; private set; }

        public void Reset()
        {
            last = null;
        }

        public void Update(TelemetryState state)
        {
            var lights = Lights(state);
            if (lights == Go && last != Go) goneAt = last == null ? state.Now : state.Now + GoMs;
            last = lights;
            Code = lights == Go && state.Now >= goneAt ? Off : lights;
        }

        private static double? Lights(TelemetryState state)
        {
            switch (state.GameName)
            {
                case TelemetryCatalog.GameIracing:
                    return Iracing(IracingFlags.Read(state));
                case TelemetryCatalog.GameRrre:
                    return RaceRoom(Computed.Number(state.Manager.GetPropertyValue(RaceRoomLights)));
                default:
                    return Generic(state);
            }
        }

        private static double? Iracing(long? bits)
        {
            if (bits == null) return null;
            if (IracingFlags.Has(bits, IracingFlags.StartGo)) return Go;
            if (IracingFlags.Has(bits, IracingFlags.StartSet)) return Set;
            return IracingFlags.Has(bits, IracingFlags.StartReady) ? Ready : Off;
        }

        private static double? Generic(TelemetryState state)
        {
            if (!(Computed.Number(state.Manager.GetPropertyValue(SimHubLights + "State")) >= 0)) return null;
            if (Shown(state, "Go")) return Go;
            if (Shown(state, "Set")) return Set;
            return Shown(state, "Ready") ? Ready : Off;
        }

        private static bool Shown(TelemetryState state, string light)
        {
            return Computed.Reported(state.Manager.GetPropertyValue(SimHubLights + light)) == true;
        }

        private static double? RaceRoom(double? lights)
        {
            if (!(lights >= 0)) return null;
            if (lights > RaceRoomReds) return Go;
            return lights == RaceRoomReds ? Set : lights > 0 ? Ready : Off;
        }
    }
}
