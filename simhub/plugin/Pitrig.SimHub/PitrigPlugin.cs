using System;
using System.Windows.Controls;
using System.Windows.Media;
using GameReaderCommon;
using SimHub.Plugins;

namespace Pitrig.SimHub
{
    [PluginName("Pitrig telemetry")]
    [PluginDescription("Finds Pitrig boards and sends each one the telemetry its dashboard uses")]
    [PluginAuthor("Pitrig")]
    public class PitrigPlugin : IPlugin, IDataPlugin, IWPFSettingsV2
    {
        private const string SettingsName = "Link";
        private const string KnobSettingsName = "Knobs";

        private static readonly Lazy<ImageSource> Icon = new Lazy<ImageSource>(Artwork.MenuIcon);

        private InputHooks hooks;
        private ScanGuard guard;

        public PluginManager PluginManager { get; set; }

        public PluginSettings Settings { get; private set; } = new PluginSettings();

        public string LeftMenuTitle => "Pitrig";

        public ImageSource PictureIcon => Icon.Value;

        internal KnobEngine Knobs { get; private set; }

        internal PluginHub Hub => PluginHub.Shared;

        public void Init(PluginManager pluginManager)
        {
            Settings = this.ReadCommonSettings(SettingsName, () => new PluginSettings());
            Hub.Attach(this);
            guard = new ScanGuard(Hub.IsPitrigPort);
            guard.Attach();
            hooks = new InputHooks(Hub.Inputs);
            hooks.Attach(this, pluginManager);
            var knobs = this.ReadCommonSettings(KnobSettingsName, () => new KnobSettings()) ?? new KnobSettings();
            Knobs = new KnobEngine(knobs, () => this.SaveCommonSettings(KnobSettingsName, knobs));
            Knobs.Attach(pluginManager);
        }

        public void End(PluginManager pluginManager)
        {
            guard?.Detach();
            hooks?.Detach();
            Knobs?.Detach();
            SaveSettings();
            Hub.Detach(this);
        }

        public Control GetWPFSettingsControl(PluginManager pluginManager)
        {
            return new SettingsControl(this);
        }

        public void Apply(PluginSettings settings)
        {
            Settings = settings;
            Hub.Apply(settings);
        }

        public void DataUpdate(PluginManager pluginManager, ref GameData data)
        {
            Hub.Update(pluginManager, data);
            Knobs.Update(data);
        }

        internal void SaveSettings()
        {
            this.SaveCommonSettings(SettingsName, Settings);
        }
    }
}
