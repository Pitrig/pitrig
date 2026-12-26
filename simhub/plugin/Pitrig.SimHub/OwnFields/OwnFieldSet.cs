using System.Collections.Generic;

namespace Pitrig.SimHub
{
    internal sealed class OwnFieldSet
    {
        public static readonly OwnFieldSet None = new OwnFieldSet();

        private const string Section = "own_fields";

        private readonly SortedDictionary<int, OwnField> fields = new SortedDictionary<int, OwnField>();

        public IEnumerable<OwnField> Fields => fields.Values;

        public IEnumerable<int> Slots => fields.Keys;

        public static OwnFieldSet Read(Dictionary<string, object> modules)
        {
            if (modules == null) return null;
            var set = new OwnFieldSet();
            foreach (var item in JsonParts.Items(modules, Section))
            {
                set.Add(OwnField.Read(item as Dictionary<string, object>, true));
            }
            return set;
        }

        public static OwnFieldSet Read(IEnumerable<string> lines, bool formulasAllowed)
        {
            var set = new OwnFieldSet();
            foreach (var line in lines) set.Add(OwnField.Read(JsonParts.Root(line), formulasAllowed));
            return set;
        }

        public OwnField At(int slot)
        {
            return fields.TryGetValue(slot, out var field) ? field : null;
        }

        private void Add(OwnField field)
        {
            if (field == null) return;
            var slot = OwnSlots.Of(field.Id);
            if (!fields.ContainsKey(slot)) fields.Add(slot, field);
        }
    }
}
