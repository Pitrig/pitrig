using System;
using System.Collections.Generic;

namespace Pitrig.SimHub
{
    internal enum OwnSource
    {
        Property,
        NCalc,
        JavaScript
    }

    internal sealed class OwnField : IEquatable<OwnField>
    {
        private readonly int hash;

        private OwnField(string id, OwnSource source, string expression, FieldRate rate, bool refused)
        {
            Id = id;
            Source = source;
            Expression = expression;
            Rate = rate;
            Refused = refused;
            hash = StringComparer.Ordinal.GetHashCode(expression) ^ id[0] << 8 ^ (int)source << 4 ^ (int)rate;
        }

        public string Id { get; }

        public OwnSource Source { get; }

        public string Expression { get; }

        public FieldRate Rate { get; }

        public bool Refused { get; }

        public char Letter => Id[0];

        public bool IsFormula => Source != OwnSource.Property;

        public static OwnField Read(Dictionary<string, object> entry, bool formulasAllowed)
        {
            var id = JsonParts.Text(entry, "id");
            var expression = JsonParts.Text(entry, "expression").Trim();
            var source = SourceOf(JsonParts.Text(entry, "source"));
            if (OwnSlots.Of(id) == OwnSlots.Nowhere || expression.Length == 0 || source == null) return null;
            return new OwnField(id, source.Value, expression, RateOf(JsonParts.Text(entry, "rate")),
                source != OwnSource.Property && !formulasAllowed);
        }

        public bool Equals(OwnField other)
        {
            return other != null && hash == other.hash && Letter == other.Letter && Source == other.Source &&
                   Rate == other.Rate && Refused == other.Refused &&
                   string.Equals(Expression, other.Expression, StringComparison.Ordinal);
        }

        public override bool Equals(object other)
        {
            return Equals(other as OwnField);
        }

        public override int GetHashCode()
        {
            return hash;
        }

        private static OwnSource? SourceOf(string name)
        {
            switch (name)
            {
                case "":
                case "property":
                    return OwnSource.Property;
                case "ncalc":
                    return OwnSource.NCalc;
                case "javascript":
                    return OwnSource.JavaScript;
                default:
                    return null;
            }
        }

        private static FieldRate RateOf(string name)
        {
            switch (name)
            {
                case "fast":
                    return FieldRate.Fast;
                case "slow":
                    return FieldRate.Slow;
                default:
                    return FieldRate.Normal;
            }
        }
    }
}
