using System;
using System.Collections.Generic;
using System.Linq;

namespace Pitrig.SimHub
{
    internal static class CatalogIndex
    {
        private const string Everything = "*";
        private const string UnknownField = "unknown telemetry field ";

        private static readonly int[] All = Served(FieldBoards.V2);

        private static readonly int[] AllReleased = Served(FieldBoards.V1);
        private static readonly Dictionary<string, int> ByName = Build(FieldBoards.V1, field => field.V1Name);
        private static readonly Dictionary<string, int> ByWireId = WithOwn(Build(FieldBoards.V2, field => field.WireId));
        private static readonly Dictionary<string, int> ByReleasedWireId = Build(FieldBoards.V1, field => field.WireId);

        public static int[] OfNames(IEnumerable<string> names)
        {
            return Resolve(names.Select(SourceOf), ByName);
        }

        private static string SourceOf(string name)
        {
            return name != null && TelemetryCatalog.DerivedSources.TryGetValue(name, out var source) ? source : name;
        }

        public static int[] OfWireIds(string list, FieldBoards board = FieldBoards.V2, OwnFieldSet own = null)
        {
            var trimmed = list.Trim();
            var released = board == FieldBoards.V1;
            if (trimmed == Everything) return released ? AllReleased : own == null ? All : All.Concat(own.Slots).ToArray();
            return Resolve(trimmed.Split(','), released ? ByReleasedWireId : ByWireId);
        }

        public static int[] ServedTo(int[] indices, FieldBoards catalog)
        {
            return indices.Where(index => OwnSlots.Holds(index)
                ? catalog == FieldBoards.V2
                : Serves(TelemetryCatalog.Fields[index], catalog)).ToArray();
        }

        private static int[] Resolve(IEnumerable<string> keys, Dictionary<string, int> map)
        {
            var indices = new SortedSet<int>();
            foreach (var key in keys)
            {
                var name = key?.Trim();
                if (string.IsNullOrEmpty(name)) continue;
                if (map.TryGetValue(name, out var index)) indices.Add(index);
                else WarnUnknown(name);
            }
            return indices.ToArray();
        }

        private static void WarnUnknown(string name)
        {
            var message = UnknownField + name;
            if (PluginLog.FirstTime(message)) PluginLog.Warn(message + " is not in this plugin's catalog and is not sent");
        }

        private static bool Serves(TelemetryField field, FieldBoards board)
        {
            return field.Boards == FieldBoards.Both || field.Boards == board;
        }

        private static int[] Served(FieldBoards board)
        {
            var fields = TelemetryCatalog.Fields;
            return Enumerable.Range(0, fields.Length).Where(index => Serves(fields[index], board)).ToArray();
        }

        private static Dictionary<string, int> WithOwn(Dictionary<string, int> map)
        {
            for (var slot = OwnSlots.First; slot < OwnSlots.Total; slot += 1) map[OwnSlots.WireId(slot)] = slot;
            return map;
        }

        private static Dictionary<string, int> Build(FieldBoards board, Func<TelemetryField, string> key)
        {
            var map = new Dictionary<string, int>(StringComparer.Ordinal);
            var fields = TelemetryCatalog.Fields;
            for (var index = 0; index < fields.Length; index += 1)
            {
                if (Serves(fields[index], board)) map[key(fields[index])] = index;
            }
            return map;
        }
    }
}
