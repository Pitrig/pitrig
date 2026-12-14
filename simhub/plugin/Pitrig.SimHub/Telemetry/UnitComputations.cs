using System;
using System.Collections.Generic;

namespace Pitrig.SimHub
{
    internal static class UnitComputations
    {
        private const string NewData = "DataCorePlugin.GameData.NewData.";

        private static readonly Dictionary<FieldComputation, Setting> Settings =
            new Dictionary<FieldComputation, Setting>
            {
                { FieldComputation.UnitsSpeed, new Setting("SpeedLocalUnit", "KM", "M", "KN") },
                { FieldComputation.UnitsPressure, new Setting("TyrePressureUnit", "K", "B", "P") },
                { FieldComputation.UnitsTemperature, new Setting("TemperatureUnit", "C", "F", "K") },
                { FieldComputation.UnitsVolume, new Setting("FuelUnit", "L", "G") }
            };

        public static bool Covers(FieldComputation computation)
        {
            return Settings.ContainsKey(computation);
        }

        public static double? Code(TelemetryState state, FieldComputation computation)
        {
            var setting = Settings[computation];
            var unit = state.Manager.GetPropertyValue(setting.Property)?.ToString();
            if (string.IsNullOrEmpty(unit)) return null;
            var code = Array.FindIndex(setting.Prefixes,
                prefix => unit.StartsWith(prefix, StringComparison.OrdinalIgnoreCase));
            return code < 0 ? (double?)null : code;
        }

        private sealed class Setting
        {
            public Setting(string property, params string[] prefixes)
            {
                Property = NewData + property;
                Prefixes = prefixes;
            }

            public string Property { get; }

            public string[] Prefixes { get; }
        }
    }
}
