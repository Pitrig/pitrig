from __future__ import annotations

from .formats import CSHARP_FORMAT_STEP


def csharp_types(computation_names: str, comparison_names: str) -> str:
    return f"""    internal enum FieldConversion
    {{
        Number,
        Text,
        Boolean,
        TimespanMs
    }}

    internal enum FieldBoards
    {{
        Both,
        V1,
        V2
    }}

    internal enum FieldRate
    {{
        Fast,
        Normal,
        Slow,
        Changes
    }}

    internal enum FieldComputation
    {{
        {computation_names}
    }}

    internal enum FieldComparison
    {{
        {comparison_names}
    }}

    internal sealed class GameSource
    {{
        public GameSource(
            string game,
            string property,
            double scale,
            object[] values,
            object fallback,
            int bit,
            bool clock)
        {{
            Game = game;
            Property = property;
            Scale = scale;
            Fallback = fallback;
            Bit = bit;
            Clock = clock;
            if (values == null) return;
            Values = new System.Collections.Generic.Dictionary<string, object>();
            for (var index = 0; index + 1 < values.Length; index += 2) Values[(string)values[index]] = values[index + 1];
        }}

        public string Game {{ get; }}

        public string Property {{ get; }}

        public double Scale {{ get; }}

        public System.Collections.Generic.Dictionary<string, object> Values {{ get; }}

        public object Fallback {{ get; }}

        public int Bit {{ get; }}

        public bool Clock {{ get; }}
    }}

    internal sealed class ProviderSource
    {{
        public ProviderSource(
            string property,
            double scale,
            bool signed,
            string speedUnit,
            string[] games,
            object[] values)
        {{
            Property = property;
            Scale = scale;
            Signed = signed;
            SpeedUnit = speedUnit;
            Games = games;
            if (values == null) return;
            Values = new System.Collections.Generic.Dictionary<double, double>();
            for (var index = 0; index + 1 < values.Length; index += 2) Values[(double)values[index]] = (double)values[index + 1];
        }}

        public bool Signed {{ get; }}

        public string SpeedUnit {{ get; }}

        public string[] Games {{ get; }}

        public System.Collections.Generic.Dictionary<double, double> Values {{ get; }}

        public string Property {{ get; }}

        public double Scale {{ get; }}
    }}

{CSHARP_FORMAT_STEP}    internal sealed class TelemetryField
    {{
        public TelemetryField(
            string wireId,
            string name,
            string property,
            string propertyFallback,
            FieldComputation computation,
            FieldConversion conversion,
            string format,
            double scale,
            string fallback,
            FieldComparison unavailableWhen,
            double unavailableValue,
            FieldRate rate,
            GameSource[] games,
            string unitProperty,
            System.Collections.Generic.Dictionary<string, double> unitFactors,
            System.Collections.Generic.Dictionary<string, double> unitOffsets,
            FormatStep[] formatSteps,
            FieldBoards boards,
            string v1Name,
            ProviderSource[] teamLinq)
        {{
            WireId = wireId;
            Name = name;
            Property = property;
            PropertyFallback = propertyFallback;
            Computation = computation;
            Conversion = conversion;
            Format = format;
            Scale = scale;
            Fallback = fallback;
            UnavailableWhen = unavailableWhen;
            UnavailableValue = unavailableValue;
            Rate = rate;
            Games = games;
            UnitProperty = unitProperty;
            UnitFactors = unitFactors;
            UnitOffsets = unitOffsets;
            FormatSteps = formatSteps;
            Boards = boards;
            V1Name = v1Name;
            TeamLinq = teamLinq;
        }}

        public string WireId {{ get; }}

        public string Name {{ get; }}

        public string Property {{ get; }}

        public string PropertyFallback {{ get; }}

        public FieldComputation Computation {{ get; }}

        public FieldConversion Conversion {{ get; }}

        public string Format {{ get; }}

        public double Scale {{ get; }}

        public string Fallback {{ get; }}

        public FieldComparison UnavailableWhen {{ get; }}

        public double UnavailableValue {{ get; }}

        public FieldRate Rate {{ get; }}

        public GameSource[] Games {{ get; }}

        public string UnitProperty {{ get; }}

        public System.Collections.Generic.Dictionary<string, double> UnitFactors {{ get; }}

        public System.Collections.Generic.Dictionary<string, double> UnitOffsets {{ get; }}

        public FormatStep[] FormatSteps {{ get; }}

        public FieldBoards Boards {{ get; }}

        public string V1Name {{ get; }}

        public ProviderSource[] TeamLinq {{ get; }}
    }}

"""
