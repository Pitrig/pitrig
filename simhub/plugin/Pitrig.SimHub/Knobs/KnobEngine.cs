using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using GameReaderCommon;
using SimHub.Plugins;

namespace Pitrig.SimHub
{
    internal sealed partial class KnobEngine
    {
        private readonly object gate = new object();
        private readonly KnobSettings settings;
        private readonly Action save;
        private readonly KnobMotor motor = new KnobMotor();
        private readonly HashSet<Knob> heard = new HashSet<Knob>();
        private readonly Dictionary<string, Dictionary<string, KnobKeys>> gameKeys =
            new Dictionary<string, Dictionary<string, KnobKeys>>();
        private readonly HashSet<string> openGames = new HashSet<string>();
        private volatile KnobChannel[] channels = new KnobChannel[0];
        private volatile GameWindow gameWindow;
        private volatile KnobLearning learning;
        private volatile string runningGame;
        private volatile bool worked;
        private volatile KnobMoment moment = new KnobMoment();
        private PluginManager manager;
        private bool attached;

        public KnobEngine(KnobSettings settings, Action save)
        {
            this.settings = settings;
            this.save = save;
        }

        public void Attach(PluginManager pluginManager)
        {
            manager = pluginManager;
            attached = true;
            manager.InputPressed += Pressed;
        }

        public void Detach()
        {
            if (!attached) return;
            manager.InputPressed -= Pressed;
            lock (gate)
            {
                attached = false;
                Rebuild();
            }
            motor.Stop();
            Save();
        }

        public void Update(GameData data)
        {
            try
            {
                Read(data);
            }
            catch (Exception exception)
            {
                Report(exception);
            }
        }

        public void LoadKeys(KnobGame game)
        {
            if (game?.Bindings == null || !settings.Enabled) return;
            Later(() =>
            {
                var found = game.Bindings.Read();
                if (found != null) KeepKeys(game, found);
                var open = game.IsOpen();
                lock (gate)
                {
                    if (open) openGames.Add(game.Id);
                    else openGames.Remove(game.Id);
                }
            });
        }

        private void KeepKeys(KnobGame game, Dictionary<string, KnobKeys> found)
        {
            lock (gate)
            {
                if (gameKeys.TryGetValue(game.Id, out var known) && Same(known, found)) return;
                gameKeys[game.Id] = found;
                if (game.Id == runningGame) Rebuild();
            }
        }

        private void Read(GameData data)
        {
            var before = moment;
            var now = before.Next(data, motor.Now);
            moment = now;
            if (data?.GameName != runningGame) Follow(data?.GameName);
            else if (now.Playing && !before.Playing) LoadKeys(KnobGames.Of(runningGame));
            if (learning != null && now.Live && gameWindow?.InFront == true) FinishLearning(false);
            var pending = false;
            foreach (var channel in channels)
            {
                if (channel.Read(manager, now)) DrivesOut(channel);
                if (channel.TakeSwapped() is KnobKeys keys) KeepSwapped(channel, keys);
                if (!worked && channel.Worked) KeepWorked();
                pending |= channel.Pending;
            }
            if (pending) motor.Wake();
        }

        private void DrivesOut(KnobChannel channel)
        {
            lock (gate)
            {
                if (settings.FromKnobs && learning == null && heard.Contains(channel.Knob)) Turn(channel);
            }
        }

        private void KeepSwapped(KnobChannel channel, KnobKeys keys)
        {
            lock (gate)
            {
                var game = KnobGames.Of(runningGame);
                if (game == null) return;
                var own = Own(game);
                var setting = channel.Setting.Id;
                if (KnobKeys.Complete(OwnKeys(own, channel.Setting))) own.Keys[setting] = keys;
                else if (!own.Reversed.Remove(setting)) own.Reversed.Add(setting);
            }
            Later(Save);
        }

        private void KeepWorked()
        {
            lock (gate)
            {
                var game = KnobGames.Of(runningGame);
                if (game == null) return;
                Own(game).Worked = true;
                worked = true;
            }
            Later(Save);
        }

        private void Follow(string game)
        {
            runningGame = game;
            lock (gate) Rebuild();
            LoadKeys(KnobGames.Of(game));
        }

        private void Rebuild()
        {
            var game = attached && settings.Enabled ? KnobGames.Of(runningGame) : null;
            worked = game != null && Own(game).Worked;
            gameWindow = game == null ? null : new GameWindow(game.Processes);
            channels = game == null ? new KnobChannel[0] : Channels(game);
            foreach (var channel in channels) channel.Aim();
            motor.Load(learning == null ? channels : new KnobChannel[0]);
        }

        private KnobChannel[] Channels(KnobGame game)
        {
            var now = moment;
            var own = Own(game);
            var window = new GameWindow(game.Processes);
            var pace = new KeyPace(own);
            return Assigned(game).Where(pair => pair.Value != null).Select(pair =>
            {
                var channel = channels.FirstOrDefault(item => item.Knob == pair.Key && item.Setting == pair.Value);
                if (channel == null)
                {
                    channel = new KnobChannel(pair.Key, pair.Value, ScaleOf(own, pair.Value), pace, window);
                    if (now.Driven) channel.Join(now.Car);
                }
                channel.Use(KeysOf(game, pair.Value));
                return channel;
            }).ToArray();
        }

        private bool Pressed(string input)
        {
            try
            {
                lock (gate) Hear(input);
            }
            catch (Exception exception)
            {
                Report(exception);
            }
            return false;
        }

        private void Hear(string input)
        {
            var taken = false;
            foreach (var knob in settings.Knobs)
            {
                var place = knob.Id == learning?.Knob ? -1 : knob.Inputs.IndexOf(input);
                if (place < 0) continue;
                taken = true;
                Turned(knob, place + 1);
            }
            if (learning == null) return;
            learning.Hear(input, taken);
            if (!learning.Complete) return;
            Keep(learning);
            learning = null;
            Rebuild();
            Later(Save);
        }

        private void Turned(Knob knob, int position)
        {
            knob.Position = position;
            heard.Add(knob);
            if (learning != null) return;
            var channel = channels.FirstOrDefault(item => item.Knob == knob);
            if (channel != null) Turn(channel);
        }

        private void Turn(KnobChannel channel)
        {
            if (channel.Turn()) Later(Save);
            motor.Wake();
        }

        private void Save()
        {
            try
            {
                lock (gate) save();
            }
            catch (Exception exception)
            {
                Report(exception);
            }
        }

        private static bool Same(Dictionary<string, KnobKeys> known, Dictionary<string, KnobKeys> found)
        {
            return known.Count == found.Count &&
                   known.All(pair => found.TryGetValue(pair.Key, out var keys) && KnobKeys.Same(keys, pair.Value));
        }

        private static void Later(Action act)
        {
            ThreadPool.QueueUserWorkItem(unused =>
            {
                try
                {
                    act();
                }
                catch (Exception exception)
                {
                    Report(exception);
                }
            });
        }

        private static void Report(Exception exception)
        {
            if (PluginLog.FirstTime("knobs " + exception.GetType().FullName + " " + exception.TargetSite))
            {
                PluginLog.Warn("the knobs met an error: " + exception);
            }
        }
    }
}
