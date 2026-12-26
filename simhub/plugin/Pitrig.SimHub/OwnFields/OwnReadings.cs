using System.Collections.Generic;
using System.Linq;
using SimHub.Plugins;

namespace Pitrig.SimHub
{
    internal sealed class OwnReadings
    {
        private readonly object gate = new object();
        private readonly Dictionary<OwnField, OwnReading> readings = new Dictionary<OwnField, OwnReading>();
        private readonly List<OwnReading> due = new List<OwnReading>();
        private readonly FormulaWorker formulas = new FormulaWorker();
        private readonly PropertyNames names = new PropertyNames();

        public PropertyNames Names => names;

        public string Text(OwnField field)
        {
            if (field == null) return null;
            lock (gate)
            {
                if (!readings.TryGetValue(field, out var reading)) readings[field] = reading = new OwnReading(field);
                return reading.Ask();
            }
        }

        public string Problem(OwnField field)
        {
            lock (gate) return readings.TryGetValue(field, out var reading) ? reading.Problem : null;
        }

        public void Watch(double now)
        {
            formulas.Watch(now);
        }

        public void Update(PluginManager manager, double now, bool playing)
        {
            var free = formulas.IsFree;
            due.Clear();
            lock (gate)
            {
                if (readings.Count == 0) return;
                foreach (var rested in readings.Where(pair => pair.Value.Rests(now)).Select(pair => pair.Key).ToList())
                {
                    readings.Remove(rested);
                }
                due.AddRange(readings.Values.Where(reading => (free || !reading.NeedsEngine) && reading.IsDue(now)));
            }
            foreach (var reading in due)
            {
                if (reading.NeedsEngine) formulas.Take(reading);
                else reading.Show(reading.Read(manager, names, now, playing));
            }
        }
    }
}
