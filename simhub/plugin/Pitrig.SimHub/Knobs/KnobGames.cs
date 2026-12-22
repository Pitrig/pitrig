using System;
using System.Linq;
using SimHub.Plugins;

namespace Pitrig.SimHub
{
    internal sealed class KnobGame
    {
        public KnobGame(string id, string title, string[] processes, params CarSetting[] settings)
        {
            Id = id;
            Title = title;
            Processes = processes;
            Settings = settings;
        }

        public string Id { get; }

        public string Title { get; }

        public string[] Processes { get; }

        public CarSetting[] Settings { get; }

        public bool Native { get; set; }

        public GameBindings Bindings { get; set; }

        public bool IsOpen()
        {
            return Processes.Any(GameBindings.Runs);
        }

        public CarSetting Find(string setting)
        {
            return Settings.FirstOrDefault(item => item.Id == setting);
        }
    }

    internal static class KnobGames
    {
        private const string Data = "DataCorePlugin.GameData.";
        private const string Raw = "DataCorePlugin.GameRawData.";
        private const string LmuCar = Raw + "PlayerNativeTelemetry.";
        private const string Highest = "Max";
        private const string CspValid = Raw + "CSP.IsValid";
        private const string CspCar = Raw + "CSP.Car.";
        private const string EvoGraphics = Raw + "Graphics.";
        private const double Percent = 100;

        public static readonly KnobGame[] All =
        {
            new KnobGame(TelemetryCatalog.GameLmu, "Le Mans Ultimate", new[] { "Le Mans Ultimate" },
                Lmu(CarSetting.Tc, "mTC"),
                Lmu(CarSetting.Abs, "mABS"),
                Measured(CarSetting.BrakeBias, manager => Percent * (1 - Rear(manager))),
                Lmu(CarSetting.TcCut, "mTCCut"),
                Lmu(CarSetting.TcSlip, "mTCSlip"),
                Lmu(CarSetting.BrakeMigration, "mMigration"),
                Lmu(CarSetting.EngineMap, "mMotorMap"),
                Lmu(CarSetting.FrontBar, "mFrontAntiSway"),
                Lmu(CarSetting.RearBar, "mRearAntiSway")) { Bindings = new LmuBindings() },
            new KnobGame(TelemetryCatalog.GameAc, "Assetto Corsa", new[] { "acs", "acs_x86" },
                Csp(CarSetting.Tc, "TractionControlMode", "TractionControlModes", true),
                Csp(CarSetting.Abs, "AbsMode", "AbsModes"),
                Measured(CarSetting.BrakeBias, manager => Percent * Number(manager, Raw + "Physics.BrakeBias")),
                Csp(CarSetting.Tc2, "TractionControl2", "TractionControl2Modes"),
                Plain(CarSetting.EngineBrake, Raw + "Physics.EngineBrake", Raw + "StaticInfo.EngineBrakeSettingsCount"),
                Plain(CarSetting.ErsDeploy, Raw + "Physics.ErsPowerLevel", Raw + "StaticInfo.ErsPowerControllerCount"),
                Plain(CarSetting.ErsRecovery, Raw + "Physics.ErsRecoveryLevel", Raw + "StaticInfo.HasERS"))
            {
                Bindings = new AcBindings()
            },
            new KnobGame(TelemetryCatalog.GameAcevo, "Assetto Corsa EVO", new[] { "AssettoCorsaEVO" },
                Measured(CarSetting.BrakeBias, manager => Evo(manager, "brake_bias")),
                Evo(CarSetting.Turbo, "turbo_level"),
                Evo(CarSetting.DiffPower, "diff_power_level"),
                Evo(CarSetting.DiffCoast, "diff_coast_level"),
                Evo(CarSetting.ErsDeploy, "ers_deployment_map"),
                Evo(CarSetting.ErsRecovery, "ers_recharge_map")) { Native = true },
            new KnobGame(TelemetryCatalog.GameAcc, "Assetto Corsa Competizione", new[] { "AC2-Win64-Shipping" },
                Measured(CarSetting.BrakeBias, manager => Number(manager, Data + "BrakeBias"))) { Native = true }
        };

        public static KnobGame Of(string game)
        {
            return All.FirstOrDefault(item => item.Id == game);
        }

        private static CarSetting Lmu(string id, string member)
        {
            return new CarSetting(id,
                manager => Number(manager, LmuCar + member + Highest) > 0 ? Number(manager, LmuCar + member) : null,
                manager => Computed.Positive(Number(manager, LmuCar + member + Highest)));
        }

        private static double? Rear(PluginManager manager)
        {
            return Computed.Positive(Number(manager, LmuCar + "mRearBrakeBias"));
        }

        private static CarSetting Csp(string id, string mode, string modes, bool wraps = false)
        {
            return new CarSetting(id,
                manager => Number(manager, CspValid) > 0 && Number(manager, CspCar + modes) > 0
                    ? Number(manager, CspCar + mode)
                    : null,
                manager => Computed.Positive(Number(manager, CspCar + modes))) { Wraps = wraps };
        }

        private static CarSetting Plain(string id, string level, string present)
        {
            return new CarSetting(id, manager => Number(manager, present) > 0 ? Number(manager, level) : null);
        }

        private static CarSetting Evo(string id, string member)
        {
            return new CarSetting(id, manager => Evo(manager, member),
                manager => Computed.Positive(Number(manager, EvoGraphics + "electronics_max_limit." + member)));
        }

        private static double? Evo(PluginManager manager, string member)
        {
            return Number(manager, EvoGraphics + "electronics_is_modifiable." + member) == 0
                ? null
                : Number(manager, EvoGraphics + "electronics." + member);
        }

        private static CarSetting Measured(string id, Func<PluginManager, double?> level)
        {
            return new CarSetting(id, manager => Computed.Positive(level(manager))) { Measured = true };
        }

        private static double? Number(PluginManager manager, string property)
        {
            return Computed.Number(manager.GetPropertyValue(property));
        }
    }
}
