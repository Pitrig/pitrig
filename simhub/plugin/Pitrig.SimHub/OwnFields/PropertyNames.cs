using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using SimHub.Plugins;

namespace Pitrig.SimHub
{
    internal sealed class PropertyNames
    {
        private const double RefreshMs = 5000;
        private const string ListMethod = "GetAllPropertiesNames";

        private readonly MethodInfo list = typeof(PluginManager).GetMethod(ListMethod, Type.EmptyTypes);
        private readonly Dictionary<string, bool> known = new Dictionary<string, bool>(StringComparer.OrdinalIgnoreCase);
        private List<string> names = new List<string>();
        private double readAt = double.NegativeInfinity;

        public bool Available => list != null;

        public bool Know(PluginManager manager, string name, double now)
        {
            if (!Available) return true;
            Refresh(manager, now);
            if (names.Count == 0) return true;
            if (!known.TryGetValue(name, out var listed))
            {
                known[name] = listed = names.Contains(name, StringComparer.OrdinalIgnoreCase);
            }
            return listed;
        }

        public List<string> All(PluginManager manager, double now)
        {
            Refresh(manager, now);
            return names;
        }

        private void Refresh(PluginManager manager, double now)
        {
            if (!Available || now - readAt < RefreshMs) return;
            readAt = now;
            try
            {
                names = new List<string>(list.Invoke(manager, null) as IEnumerable<string> ?? new string[0]);
                known.Clear();
            }
            catch (Exception exception)
            {
                if (PluginLog.FirstTime(ListMethod))
                {
                    PluginLog.Warn("the names of SimHub's properties could not be read: " + exception.GetBaseException().Message);
                }
            }
        }
    }
}
