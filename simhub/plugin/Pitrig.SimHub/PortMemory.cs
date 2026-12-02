using System;
using System.Collections.Generic;

namespace Pitrig.SimHub
{
    internal sealed class PortMemory
    {
        private readonly object gate = new object();
        private readonly HashSet<string> answered = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        private readonly HashSet<string> judged = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        private Action<string, bool> verdict = (port, answer) => { };

        public void Attach(Action<string, bool> onVerdict)
        {
            verdict = onVerdict;
        }

        public bool HasAnswered(string port)
        {
            lock (gate) return answered.Contains(port);
        }

        public void Silent(string port)
        {
            bool first;
            lock (gate)
            {
                first = !answered.Contains(port) && judged.Add(port);
            }
            PluginLog.Info(port + " did not answer as a Pitrig board");
            if (first) verdict(port, false);
        }

        public void Answered(string port)
        {
            bool first;
            lock (gate) first = answered.Add(port);
            if (first) verdict(port, true);
        }

        public void Gone(string port)
        {
            lock (gate)
            {
                answered.Remove(port);
            }
        }
    }
}
