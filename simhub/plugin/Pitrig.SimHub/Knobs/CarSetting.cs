using System;
using SimHub.Plugins;

namespace Pitrig.SimHub
{
    internal sealed class CarSetting
    {
        public const string Tc = "tc";
        public const string TcCut = "tc_cut";
        public const string TcSlip = "tc_slip";
        public const string Tc2 = "tc2";
        public const string Abs = "abs";
        public const string BrakeBias = "brake_bias";
        public const string BrakeMigration = "brake_migration";
        public const string FrontBar = "front_bar";
        public const string RearBar = "rear_bar";
        public const string EngineMap = "engine_map";
        public const string EngineBrake = "engine_brake";
        public const string ErsDeploy = "ers_deploy";
        public const string ErsRecovery = "ers_recovery";
        public const string Turbo = "turbo";
        public const string DiffPower = "diff_power";
        public const string DiffCoast = "diff_coast";

        public const double WholeStep = 1;

        private const double MeasuredStep = 0.5;

        private readonly Func<PluginManager, double?> level;
        private readonly Func<PluginManager, double?> top;

        public CarSetting(string id, Func<PluginManager, double?> level, Func<PluginManager, double?> top = null)
        {
            Id = id;
            this.level = level;
            this.top = top;
        }

        public string Id { get; }

        public bool Wraps { get; set; }

        public bool Measured { get; set; }

        public double Step => Measured ? MeasuredStep : WholeStep;

        public double? Level(PluginManager manager)
        {
            var value = level(manager);
            if (value == null || value < 0) return null;
            return Measured ? value : Math.Round(value.Value);
        }

        public double? Top(PluginManager manager)
        {
            return top?.Invoke(manager);
        }
    }
}
