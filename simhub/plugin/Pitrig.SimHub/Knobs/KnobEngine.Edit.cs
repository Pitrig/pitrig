using System;
using System.Collections.Generic;
using System.Linq;

namespace Pitrig.SimHub
{
    internal sealed partial class KnobEngine
    {
        private const int IdLength = 8;

        public KnobPanelView Describe(KnobGame game)
        {
            lock (gate)
            {
                var view = new KnobPanelView
                {
                    Enabled = settings.Enabled,
                    FromKnobs = settings.FromKnobs,
                    RunningGame = runningGame,
                    GameOpen = openGames.Contains(game.Id),
                    Worked = Own(game).Worked,
                    Learning = learning?.Knob,
                    Found = learning?.Positions.Count ?? 0,
                    Relative = learning != null && learning.Relative,
                    Taken = learning != null && learning.Taken
                };
                foreach (var pair in Assigned(game)) view.Knobs.Add(Describe(game, pair.Key, pair.Value));
                return view;
            }
        }

        public void Enable(bool enabled)
        {
            Change(() =>
            {
                settings.Enabled = enabled;
                learning = null;
            });
            if (enabled) LoadKeys(KnobGames.Of(runningGame));
            else motor.Stop();
        }

        public void TakeFromKnobs(bool take)
        {
            Change(() => settings.FromKnobs = take);
        }

        public void Learn(string knob)
        {
            Change(() => learning = new KnobLearning(knob ?? Guid.NewGuid().ToString("N").Substring(0, IdLength)));
        }

        public void FinishLearning(bool keep)
        {
            if (learning == null) return;
            Change(() =>
            {
                if (keep && learning != null && learning.Positions.Count >= KnobLearning.MinimumPositions) Keep(learning);
                learning = null;
            });
        }

        public void Reverse(string knob)
        {
            Change(() =>
            {
                var turned = Find(knob);
                turned.Inputs.Reverse();
                if (turned.Position > 0) turned.Position = turned.Inputs.Count + 1 - turned.Position;
            });
        }

        public void Remove(string knob)
        {
            Change(() =>
            {
                settings.Knobs.Remove(Find(knob));
                foreach (var own in settings.Games.Values) own.Settings.Remove(knob);
            });
        }

        public void Assign(KnobGame game, string knob, string setting)
        {
            Change(() =>
            {
                var own = Own(game);
                var before = Assigned(game).ToDictionary(pair => pair.Key.Id, pair => pair.Value?.Id ?? string.Empty);
                var other = setting.Length == 0 ? null : before.FirstOrDefault(pair => pair.Value == setting).Key;
                if (other != null && other != knob) own.Settings[other] = before[knob];
                own.Settings[knob] = setting;
                var chosen = Find(knob);
                if (setting.Length > 0) chosen.Setting = chosen.Setting ?? setting;
            });
        }

        public void Shift(KnobGame game, CarSetting setting, int steps)
        {
            Change(() =>
            {
                var scale = ScaleOf(Own(game), setting);
                if (!setting.Measured) scale.First = Shifted(scale.First, setting, steps);
                else if (moment.Car is string car && scale.Cars.TryGetValue(car, out var first)) scale.Cars[car] = Shifted(first, setting, steps);
            });
        }

        public void UseKeys(KnobGame game, CarSetting setting, int up, int down)
        {
            Change(() => Own(game).Keys[setting.Id] = new KnobKeys { Up = up, Down = down });
        }

        public void ForgetKeys(KnobGame game, CarSetting setting)
        {
            Change(() => Own(game).Keys.Remove(setting.Id));
        }

        public KeysGiven GiveKeys(KnobGame game)
        {
            string[] wanted;
            lock (gate) wanted = Assigned(game).Where(pair => pair.Value != null).Select(pair => pair.Value.Id).ToArray();
            var given = game.Bindings.Give(wanted, game.Processes);
            var found = given == KeysGiven.Done || given == KeysGiven.NoFreeKeys ? game.Bindings.Read() : null;
            if (found != null) Change(() => TakeGiven(game, wanted, found));
            return given;
        }

        private void TakeGiven(KnobGame game, string[] wanted, Dictionary<string, KnobKeys> found)
        {
            gameKeys[game.Id] = found;
            var own = Own(game).Keys;
            foreach (var setting in wanted.Where(own.ContainsKey))
            {
                if (!found.TryGetValue(setting, out var keys) || !KnobKeys.Complete(keys)) continue;
                if (!KnobKeys.SamePair(own[setting], keys)) own.Remove(setting);
            }
        }

        private static double Shifted(double first, CarSetting setting, int steps)
        {
            return Math.Max(0, first + steps * setting.Step);
        }

        private void Change(Action change)
        {
            lock (gate)
            {
                change();
                Rebuild();
            }
            Later(Save);
        }

        private void Keep(KnobLearning learned)
        {
            var knob = Find(learned.Knob);
            if (knob == null)
            {
                knob = new Knob { Id = learned.Knob };
                settings.Knobs.Add(knob);
            }
            knob.Inputs = learned.Positions.ToList();
            knob.Position = knob.Inputs.IndexOf(learned.Latest) + 1;
            heard.Add(knob);
        }

        private KnobView Describe(KnobGame game, Knob knob, CarSetting setting)
        {
            var view = new KnobView
            {
                Id = knob.Id,
                Inputs = knob.Inputs.ToArray(),
                Position = knob.Position,
                Heard = heard.Contains(knob),
                Setting = setting
            };
            if (setting == null) return view;
            var own = Own(game);
            view.First = setting.Measured ? (double?)null : ScaleOf(own, setting).First;
            view.Keys = KeysOf(game, setting);
            view.GameKeys = GameKeysOf(game, setting);
            channels.FirstOrDefault(item => item.Knob == knob && item.Setting == setting)?.Describe(view);
            return view;
        }

        private List<KeyValuePair<Knob, CarSetting>> Assigned(KnobGame game)
        {
            var chosen = Own(game).Settings;
            var taken = new HashSet<string>(settings.Knobs.Where(knob => chosen.ContainsKey(knob.Id)).Select(knob => chosen[knob.Id]));
            return settings.Knobs.Select(knob =>
            {
                if (!chosen.TryGetValue(knob.Id, out var id) && knob.Setting != null && taken.Add(knob.Setting)) id = knob.Setting;
                return new KeyValuePair<Knob, CarSetting>(knob, game.Find(id));
            }).ToList();
        }

        private Knob Find(string knob)
        {
            return settings.Knobs.FirstOrDefault(item => item.Id == knob);
        }

        private GameKnobs Own(KnobGame game)
        {
            if (!settings.Games.TryGetValue(game.Id, out var own)) settings.Games[game.Id] = own = new GameKnobs();
            return own;
        }

        private static KnobScale ScaleOf(GameKnobs own, CarSetting setting)
        {
            if (own.Scales.TryGetValue(setting.Id, out var scale)) return scale;
            return own.Scales[setting.Id] = new KnobScale();
        }

        private KnobKeys KeysOf(KnobGame game, CarSetting setting)
        {
            var own = Own(game);
            var chosen = OwnKeys(own, setting);
            if (KnobKeys.Complete(chosen)) return chosen;
            var found = GameKeysOf(game, setting);
            if (!KnobKeys.Complete(found)) return chosen ?? found;
            return own.Reversed.Contains(setting.Id) ? found.Reversed() : found;
        }

        private KnobKeys GameKeysOf(KnobGame game, CarSetting setting)
        {
            return gameKeys.TryGetValue(game.Id, out var all) && all.TryGetValue(setting.Id, out var keys) ? keys : null;
        }

        private static KnobKeys OwnKeys(GameKnobs own, CarSetting setting)
        {
            return own.Keys.TryGetValue(setting.Id, out var keys) ? keys : null;
        }
    }
}
