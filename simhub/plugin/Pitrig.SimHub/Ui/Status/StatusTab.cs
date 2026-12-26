using System;
using System.Windows;
using System.Windows.Controls;
using SimHub.Plugins.Styles;

namespace Pitrig.SimHub
{
    internal sealed class StatusTab
    {
        private const double NarrowestShifts = 210;
        private const double NarrowestCard = 420;
        private const double NameSize = 14;

        private readonly StatusReader reader;
        private readonly StatusHead head;
        private readonly Notices notices = new Notices();
        private readonly ChainPanel chain = new ChainPanel();
        private readonly Sketch<int> lights = LightsArt.Strip();
        private readonly TextBlock shifts = PageParts.Caption(string.Empty);

        public StatusTab(PitrigPlugin plugin, Action<Action<PluginSettings>> change, Action showPort, Action report)
        {
            reader = new StatusReader(plugin, showPort);
            head = new StatusHead(plugin.Settings.Enabled, on => change(settings => settings.Enabled = on));
            var tell = new SHButtonSecondary { Content = UiText.ReportTitle, VerticalAlignment = VerticalAlignment.Center };
            tell.Click += (sender, arguments) => report();
            var wrong = Named(UiText.StatusWrong, PageParts.Caption(UiText.StatusWrongHint));
            Content = PageParts.Page(
                head.Root,
                notices,
                new Plate(chain) { Padding = new Thickness(24, 14, 24, 14) },
                new TileGrid(NarrowestCard,
                    new Plate(AdaptivePanel.WideRow(Named(UiText.StatusShiftPoints, shifts), lights, NarrowestShifts)),
                    new Plate(AdaptivePanel.WideRow(wrong, tell))));
        }

        public UIElement Content { get; }

        public void Show()
        {
            var view = reader.Read();
            head.Show(view.Head);
            notices.Show(view.Notices);
            chain.Show(view);
            lights.Show(view.Lit);
            shifts.Text = view.Shifts;
        }

        private static StackPanel Named(string name, UIElement detail)
        {
            var texts = PageParts.Stack(PageParts.Name(name, NameSize), detail);
            texts.VerticalAlignment = VerticalAlignment.Center;
            return texts;
        }
    }
}
