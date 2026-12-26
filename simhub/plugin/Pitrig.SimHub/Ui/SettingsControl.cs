using System;
using System.Collections.Generic;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Threading;
using SimHub.Plugins.Styles;

namespace Pitrig.SimHub
{
    internal sealed partial class SettingsControl : UserControl
    {
        private static readonly TimeSpan PageRefresh = TimeSpan.FromMilliseconds(500);
        private static readonly TimeSpan LiveRefresh = TimeSpan.FromMilliseconds(100);
        private static readonly TimeSpan KnobsRefresh = TimeSpan.FromMilliseconds(50);
        private static readonly TimeSpan SaveDelay = TimeSpan.FromSeconds(1);

        private readonly PitrigPlugin plugin;
        private readonly SHTabControl tabs = new SHTabControl();
        private readonly Dictionary<TabItem, Action> shows = new Dictionary<TabItem, Action>();
        private readonly TabItem statusTab;
        private readonly TabItem buttonsTab;
        private readonly TabItem knobsTab;
        private readonly DispatcherTimer refresh = new DispatcherTimer { Interval = PageRefresh };
        private readonly DispatcherTimer save = new DispatcherTimer { Interval = SaveDelay };

        public SettingsControl(PitrigPlugin plugin)
        {
            this.plugin = plugin;
            SettingsTab settings = null;
            Action report = () => ReportWindow.Open(this, plugin);
            var status = new StatusTab(plugin, Change, () =>
            {
                tabs.SelectedIndex = 1;
                settings.RevealPort();
            }, report);
            settings = new SettingsTab(plugin, Change);
            var buttons = new ButtonsTab(plugin.Hub.Inputs, plugin.Hub.Boards.Describe, plugin.Knobs, () => tabs.SelectedItem = knobsTab);
            var knobs = new KnobsTab(plugin.Knobs, plugin.Hub.Inputs, () => tabs.SelectedItem = buttonsTab);
            var about = new AboutTab(plugin.Hub, report);
            statusTab = Add(UiText.TabsStatus, status.Content, status.Show);
            Add(UiText.TabsSettings, settings.Content, settings.Show);
            buttonsTab = Add(UiText.TabsButtons, buttons.Content, buttons.Show);
            knobsTab = Add(UiText.TabsKnobs, knobs.Content, knobs.Show);
            Add(UiText.TabsAbout, about.Content, about.Show);
            AddDiagnostics();
            tabs.SelectedIndex = 0;
            tabs.SelectionChanged += (sender, arguments) =>
            {
                if (!ReferenceEquals(arguments.OriginalSource, tabs)) return;
                Pace();
                if (!ReferenceEquals(tabs.SelectedItem, knobsTab)) knobs.Leave();
                Show();
            };
            Content = tabs;
            refresh.Tick += (sender, arguments) =>
            {
                Pace();
                Show();
            };
            save.Tick += (sender, arguments) => Save();
            Loaded += (sender, arguments) =>
            {
                refresh.Start();
                Show();
            };
            Unloaded += (sender, arguments) =>
            {
                refresh.Stop();
                knobs.Leave();
                if (save.IsEnabled) Save();
            };
        }

        partial void AddDiagnostics();

        private void Pace()
        {
            var next = RefreshOf(tabs.SelectedItem);
            if (refresh.Interval != next) refresh.Interval = next;
        }

        private TimeSpan RefreshOf(object tab)
        {
            if (ReferenceEquals(tab, knobsTab)) return KnobsRefresh;
            var live = ReferenceEquals(tab, buttonsTab) || ReferenceEquals(tab, statusTab) && Window.GetWindow(this)?.IsActive == true;
            return live ? LiveRefresh : PageRefresh;
        }

        private TabItem Add(string header, UIElement content, Action show)
        {
            var tab = PageParts.Tab(header, content);
            tabs.Items.Add(tab);
            if (show != null) shows[tab] = show;
            return tab;
        }

        private void Change(Action<PluginSettings> change)
        {
            var next = plugin.Settings.Copy();
            change(next);
            plugin.Apply(next);
            save.Stop();
            save.Start();
            Show();
        }

        private void Save()
        {
            save.Stop();
            plugin.SaveSettings();
        }

        private void Show()
        {
            if (!(tabs.SelectedItem is TabItem tab) || !shows.TryGetValue(tab, out var show)) return;
            show();
            UpdateLayout();
        }
    }
}
