using System;
using System.Globalization;
using System.Windows;
using System.Windows.Controls;
using SimHub.Plugins.Styles;

namespace Pitrig.SimHub
{
    internal sealed class AboutTab
    {
        private const string Website = "https://www.pitrig.com";
        private const string Guides = Website + "/docs";
        private const string Repository = "https://github.com/Pitrig/pitrig";
        private const string Contact = Website + "/contact";
        private const string Email = "contact.pitrig@gmail.com";
        private const string Discord = "https://discord.gg/er2VUvXr4M";
        private const string License = "https://www.apache.org/licenses/LICENSE-2.0";
        private const double WordmarkHeight = 44;
        private const double TitleSize = 16;

        private readonly PluginHub hub;
        private readonly TextBlock technical = PageParts.Caption(string.Empty);

        public AboutTab(PluginHub hub, Action report)
        {
            this.hub = hub;
            var version = typeof(PitrigPlugin).Assembly.GetName().Version.ToString(3);
            var configurator = PageParts.ConfiguratorButton();
            var wordmark = Artwork.Wordmark(WordmarkHeight);
            wordmark.Margin = PageParts.BlockMargin;
            var details = PageParts.Section(UiText.AboutTechnical, technical);
            details.Expandable = true;
            details.IsExpanded = false;
            Content = AdaptivePanel.Columns(
                PageParts.Stack(
                    PageParts.Indented(
                        wordmark,
                        new TextBlock
                        {
                            Text = UiText.AboutTitle,
                            FontSize = TitleSize,
                            FontWeight = FontWeights.SemiBold,
                            TextWrapping = TextWrapping.Wrap,
                            Margin = PageParts.BlockMargin
                        },
                        PageParts.Caption(UiText.AboutVersion(version)),
                        PageParts.Text(UiText.AboutIntro)),
                    PageParts.Section(UiText.AboutUpdates,
                        AdaptivePanel.Row(PageParts.Text(UiText.AboutUpdatesText), configurator))),
                PageParts.Stack(
                    PageParts.Section(UiText.AboutLinks, Links(
                        PageParts.Link(UiText.AboutWebsite, Website),
                        PageParts.Link(UiText.AboutGuides, Guides),
                        PageParts.Link(UiText.AboutSourceCode, Repository),
                        ReportLink(report))),
                    PageParts.Section(UiText.AboutContact,
                        PageParts.Text(UiText.AboutContactText),
                        Links(
                            PageParts.Link(UiText.AboutContactForm, Contact),
                            PageParts.Link(UiText.AboutDiscord, Discord),
                            PageParts.Link(Email, "mailto:" + Email))),
                    PageParts.Section(UiText.AboutStatistics, PageParts.Text(UiText.AboutStatisticsText)),
                    PageParts.Section(UiText.AboutLicense,
                        PageParts.Text(UiText.AboutLicenseText),
                        Links(PageParts.Link(UiText.AboutReadLicense, License))),
                    details));
        }

        public UIElement Content { get; }

        private static Button ReportLink(Action report)
        {
            var link = new SHLinkButton { Content = UiText.ReportTitle, HorizontalAlignment = HorizontalAlignment.Left };
            link.Click += (sender, arguments) => report();
            return link;
        }

        private static WrapPanel Links(params Button[] links)
        {
            var panel = new WrapPanel { Margin = PageParts.RowMargin };
            foreach (var link in links)
            {
                link.Margin = new Thickness(0, 2, 16, 2);
                panel.Children.Add(link);
            }
            return panel;
        }

        public void Show()
        {
            var link = hub.Link;
            technical.Text = UiText.AboutTechnicalText(
                cost: (hub.CostMicroseconds / 1000).ToString("0.000", CultureInfo.InvariantCulture),
                rate: hub.UpdatesPerSecond,
                packets: link.PacketsSent,
                errors: link.SendErrors);
        }
    }
}
