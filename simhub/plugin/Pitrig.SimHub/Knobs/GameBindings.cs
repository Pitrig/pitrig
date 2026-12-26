using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Text;

namespace Pitrig.SimHub
{
    internal enum KeysGiven
    {
        Done,
        GameRuns,
        NoFile,
        NoFreeKeys,
        Failed
    }

    internal abstract class GameBindings
    {
        private const string BackupSuffix = ".pitrig-backup";
        private const string DraftSuffix = ".pitrig-draft";
        private const int FirstSpareKey = 0x7C;
        private const int SpareKeys = 12;

        private static readonly Encoding Bytes = Encoding.GetEncoding("ISO-8859-1");

        private readonly Dictionary<string, string[]> names;

        protected GameBindings(Dictionary<string, string[]> names)
        {
            this.names = names;
        }

        public bool Knows(string setting)
        {
            return names.ContainsKey(setting);
        }

        public Dictionary<string, KnobKeys> Read()
        {
            try
            {
                var path = FindFile();
                return path == null ? null : Collect(Load(path));
            }
            catch (Exception exception)
            {
                Report(exception);
                return null;
            }
        }

        public KeysGiven Give(IEnumerable<string> settings, string[] processes)
        {
            try
            {
                if (processes.Any(Runs)) return KeysGiven.GameRuns;
                var path = FindFile();
                if (path == null) return KeysGiven.NoFile;
                var text = Load(path);
                var result = KeysGiven.Done;
                foreach (var name in settings.Where(Knows).SelectMany(setting => names[setting]))
                {
                    if (Keys(text)(name) != 0) continue;
                    var spare = Enumerable.Range(FirstSpareKey, SpareKeys).FirstOrDefault(key => !Uses(text, key));
                    if (spare != 0) text = Assign(text, name, spare);
                    else result = KeysGiven.NoFreeKeys;
                }
                Store(path, text);
                return result;
            }
            catch (Exception exception)
            {
                Report(exception);
                return KeysGiven.Failed;
            }
        }

        protected abstract string FindFile();

        protected abstract Func<string, int> Keys(string text);

        protected abstract bool Uses(string text, int key);

        protected abstract string Assign(string text, string name, int key);

        private Dictionary<string, KnobKeys> Collect(string text)
        {
            var key = Keys(text);
            return names.ToDictionary(pair => pair.Key,
                pair => new KnobKeys { Up = key(pair.Value[0]), Down = key(pair.Value[1]) });
        }

        private static string Load(string path)
        {
            using (var file = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
            using (var reader = new StreamReader(file, Bytes, false)) return reader.ReadToEnd();
        }

        private static void Store(string path, string text)
        {
            var draft = path + DraftSuffix;
            File.WriteAllText(draft, text, Bytes);
            File.Replace(draft, path, File.Exists(path + BackupSuffix) ? null : path + BackupSuffix);
        }

        internal static bool Runs(string process)
        {
            var running = Process.GetProcessesByName(process);
            foreach (var item in running) item.Dispose();
            return running.Length > 0;
        }

        private void Report(Exception exception)
        {
            if (PluginLog.FirstTime(GetType().Name)) PluginLog.Warn("the keys of a game could not be used: " + exception);
        }
    }
}
