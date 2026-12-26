namespace Pitrig.SimHub
{
    internal static class AccGraphics
    {
        private const string Prefix = "DataCorePlugin.GameRawData.Graphics.";

        public static object Read(TelemetryState state, string pascalName)
        {
            return state.Manager.GetPropertyValue(Prefix + pascalName) ??
                   state.Manager.GetPropertyValue(Prefix + char.ToLowerInvariant(pascalName[0]) + pascalName.Substring(1));
        }
    }
}
