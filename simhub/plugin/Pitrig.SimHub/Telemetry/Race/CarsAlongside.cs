namespace Pitrig.SimHub
{
    internal static class CarsAlongside
    {
        private const string IracingSides = "DataCorePlugin.GameRawData.Telemetry.CarLeftRight";
        private const string LeftProperty = "DataCorePlugin.GameData.SpotterCarLeft";
        private const string RightProperty = "DataCorePlugin.GameData.SpotterCarRight";
        private const int Left = 1;
        private const int Right = 2;
        private const int Either = 4;

        private static readonly int[] IracingCodes = { 0, 0, Left, Right, Left | Right, Left, Right };

        public static double? Bits(TelemetryState state)
        {
            if (state.Status == null) return null;
            var sides = state.GameName == TelemetryCatalog.GameIracing ? Reported(state) ?? Seen(state) : Seen(state);
            return sides > 0 ? sides | Either : sides;
        }

        private static int? Reported(TelemetryState state)
        {
            var code = Computed.Number(state.Manager.GetPropertyValue(IracingSides));
            return code >= 0 && code < IracingCodes.Length ? IracingCodes[(int)code.Value] : (int?)null;
        }

        private static int? Seen(TelemetryState state)
        {
            var left = Computed.Number(state.Manager.GetPropertyValue(LeftProperty));
            var right = Computed.Number(state.Manager.GetPropertyValue(RightProperty));
            if (left == null && right == null) return null;
            return (left > 0 ? Left : 0) | (right > 0 ? Right : 0);
        }
    }
}
