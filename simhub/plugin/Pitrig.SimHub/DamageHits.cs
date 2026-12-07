namespace Pitrig.SimHub
{
    internal sealed class DamageHits
    {
        private const string DamageMax = "DataCorePlugin.GameData.NewData.CarDamagesMax";
        private const string IracingRepair = "DataCorePlugin.GameRawData.Telemetry.PitRepairLeft";
        private const string IracingOptionalRepair = "DataCorePlugin.GameRawData.Telemetry.PitOptRepairLeft";
        private const double Step = 0.5;
        private const double QuietMs = 1000;

        private double? last;
        private double? lastRise;
        private double? resetAt;

        public uint Count { get; private set; }

        public void Reset(double now)
        {
            last = null;
            lastRise = null;
            Count = 0;
            resetAt = now;
        }

        public double? Shown(double now)
        {
            return resetAt != null && now - resetAt.Value < QuietMs ? null : (double?)Count;
        }

        public void Update(TelemetryState state)
        {
            var total = Total(state);
            if (total == null) return;
            if (last != null && total.Value >= last.Value + Step)
            {
                if (lastRise == null || state.Now - lastRise.Value >= QuietMs) Count++;
                lastRise = state.Now;
            }
            last = total;
        }

        private static double? Total(TelemetryState state)
        {
            var status = state.Status;
            if (status == null) return null;
            return status.CarDamage1 + status.CarDamage2 + status.CarDamage3 + status.CarDamage4
                + (Raw(state, DamageMax) ?? 0)
                + (Raw(state, IracingRepair) ?? 0)
                + (Raw(state, IracingOptionalRepair) ?? 0);
        }

        private static double? Raw(TelemetryState state, string property)
        {
            return Computed.Number(state.Manager?.GetPropertyValue(property));
        }
    }
}
