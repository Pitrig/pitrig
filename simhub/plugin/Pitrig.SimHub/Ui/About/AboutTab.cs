using System;
using System.Globalization;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Documents;
using System.Windows.Media;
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
        private const string WebsiteName = "pitrig.com";
        private const string GuidesName = "pitrig.com/docs";
        private const string RepositoryName = "github.com/Pitrig";
        private const double HeroHeight = 292;
        private const double WordmarkHeight = 128;
        private const double VersionSize = 20;
        private const double NameSize = 15;
        private const double BadgeSize = 42;
        private const double IconSize = 23;
        private const double NarrowestDoor = 250;
        private const double NarrowestText = 340;
        private const double ButtonGap = 8;

        private static readonly Brush HeroInk = Paint.Solid(0xFFF2F3F5);
        private static readonly Brush BadgePaper = Paint.Solid(0xFF0F1013);
        private static readonly Brush BadgeInk = Paint.Solid(0xFFC27BFF);

        private readonly PluginHub hub;
        private readonly TextBlock technical = PageParts.Caption(string.Empty);

        public AboutTab(PluginHub hub, Action report)
        {
            this.hub = hub;
            var tell = new SHButtonSecondary { Content = UiText.ReportTitle };
            tell.Click += (sender, arguments) => report();
            var form = new SHButtonSecondary { Content = UiText.AboutContactForm, ToolTip = Contact };
            form.Click += (sender, arguments) => ConfiguratorApp.Start(Contact);
            var mail = PageParts.Link(Email, "mailto:" + Email);
            mail.Margin = PageParts.BlockMargin;
            Content = PageParts.Page(
                Banner(),
                new TileGrid(NarrowestDoor,
                    Door(Icons.Globe, UiText.AboutWebsite, WebsiteName, Website),
                    Door(Icons.Book, UiText.AboutGuides, GuidesName, Guides),
                    Door(Icons.Chat, UiText.AboutDiscord, UiText.AboutCommunity, Discord),
                    Door(Icons.Code, UiText.AboutSourceCode, RepositoryName, Repository)),
                new TileGrid(NarrowestText,
                    Story(UiText.AboutHow, UiText.AboutIntro, Paragraph(UiText.AboutUpdatesText), Row(PageParts.ConfiguratorButton())),
                    Story(UiText.AboutContact, UiText.AboutContactText, Row(form, tell), mail),
                    Story(UiText.AboutStatistics, UiText.AboutStatisticsText)),
                AdaptivePanel.WideRow(
                    PageParts.Stack(PageParts.Caption(UiText.AboutLicenseText), technical),
                    PageParts.Link(UiText.AboutReadLicense, License)));
        }

        public UIElement Content { get; }

        public void Show()
        {
            var link = hub.Link;
            technical.Text = UiText.AboutTechnicalText(
                cost: (hub.CostMicroseconds / 1000).ToString("0.000", CultureInfo.InvariantCulture),
                rate: hub.UpdatesPerSecond,
                packets: link.PacketsSent,
                errors: link.SendErrors);
        }

        private static UIElement Banner()
        {
            var version = typeof(PitrigPlugin).Assembly.GetName().Version.ToString(3);
            var name = PageParts.Name(UiText.AboutVersion(version), VersionSize);
            name.Margin = new Thickness(0, 14, 0, 0);
            var texts = PageParts.Stack(Artwork.Wordmark(WordmarkHeight), name, PageParts.Caption(UiText.AboutTitle));
            texts.Margin = new Thickness(44, 0, 20, 0);
            texts.VerticalAlignment = VerticalAlignment.Center;
            TextElement.SetForeground(texts, HeroInk);
            var banner = new Grid { Height = HeroHeight };
            banner.Children.Add(new Hero());
            banner.Children.Add(texts);
            return banner;
        }

        private static UIElement Door(Geometry icon, string title, string detail, string address)
        {
            var picture = Icons.Of(icon, IconSize, BadgeInk);
            picture.HorizontalAlignment = HorizontalAlignment.Center;
            var badge = new Border
            {
                Width = BadgeSize,
                Height = BadgeSize,
                CornerRadius = new CornerRadius(10),
                Background = BadgePaper,
                VerticalAlignment = VerticalAlignment.Center,
                Child = picture
            };
            var texts = PageParts.Stack(PageParts.Name(title, NameSize), PageParts.Caption(detail));
            return new Tile(PageParts.Beside(badge, 14, texts), () => ConfiguratorApp.Start(address))
            {
                Padding = new Thickness(16, 13, 16, 13),
                ToolTip = address
            };
        }

        private static UIElement Story(string title, string text, params UIElement[] rest)
        {
            var story = PageParts.Stack(PageParts.Name(title, NameSize), Paragraph(text));
            foreach (var part in rest) story.Children.Add(part);
            return new Plate(story);
        }

        private static UIElement Paragraph(string text)
        {
            var paragraph = PageParts.Caption(text);
            paragraph.Margin = PageParts.RowMargin;
            return paragraph;
        }

        private static UIElement Row(params Button[] buttons)
        {
            var row = new WrapPanel { Margin = new Thickness(0, 4, 0, 0) };
            foreach (var button in buttons)
            {
                button.Margin = new Thickness(0, 6, ButtonGap, 0);
                row.Children.Add(button);
            }
            return row;
        }
    }
}
