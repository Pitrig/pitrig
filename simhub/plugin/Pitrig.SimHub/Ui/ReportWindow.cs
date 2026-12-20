using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Threading;
using SimHub.Plugins.Styles;

namespace Pitrig.SimHub
{
    internal sealed class ReportWindow : Window
    {
        private const string Discord = "https://discord.gg/er2VUvXr4M";
        private const string Issues = "https://github.com/Pitrig/pitrig/issues/new/choose";
        private const string Privacy = "https://www.pitrig.com/privacy";
        private const double StartWidth = 640;
        private const double ScreenShare = 0.9;
        private const double PreviewHeight = 320;
        private const double ButtonGap = 8;
        private const double DimmedOpacity = 0.5;

        private static ReportWindow open;

        private readonly PitrigPlugin plugin;
        private readonly ReportForm form;
        private readonly string endpoint = ReportSender.Endpoint();
        private readonly TextBlock result = PageParts.Text(string.Empty);
        private readonly SHLinkButton showSent = new SHLinkButton { HorizontalAlignment = HorizontalAlignment.Left };
        private readonly TextBox preview = new TextBox
        {
            IsReadOnly = true,
            TextWrapping = TextWrapping.Wrap,
            FontFamily = new FontFamily("Consolas"),
            MaxHeight = PreviewHeight,
            VerticalScrollBarVisibility = ScrollBarVisibility.Auto,
            Visibility = Visibility.Collapsed,
            Margin = PageParts.RowMargin
        };
        private readonly SHButtonSecondary send = new SHButtonSecondary { Content = UiText.ReportSend };
        private readonly SHButtonSecondary copy = new SHButtonSecondary { Content = UiText.ReportCopy };
        private readonly SHButtonSecondary close = new SHButtonSecondary { Content = UiText.ReportClose };
        private bool sending;
        private bool sent;

        private ReportWindow(PitrigPlugin plugin, Window parent)
        {
            this.plugin = plugin;
            form = new ReportForm(plugin.Hub.RunningGame);
            Title = UiText.ReportTitle;
            Width = StartWidth;
            SizeToContent = SizeToContent.Height;
            MaxHeight = SystemParameters.WorkArea.Height * ScreenShare;
            ContentRendered += (sender, arguments) => KeepSize();
            ShowInTaskbar = false;
            if (parent != null)
            {
                Owner = parent;
                Background = parent.Background;
                Foreground = parent.Foreground;
            }
            WindowStartupLocation = parent != null ? WindowStartupLocation.CenterOwner : WindowStartupLocation.CenterScreen;
            showSent.Content = UiText.ReportShowSent;
            showSent.Click += (sender, arguments) => ToggleSent();
            send.Click += (sender, arguments) => Send();
            copy.Click += (sender, arguments) => Copy();
            close.Click += (sender, arguments) => Close();
            form.Changed += Refresh;
            Content = Layout();
            if (endpoint == null)
            {
                send.Visibility = Visibility.Collapsed;
                result.Text = UiText.ReportNotOfficial;
            }
            Refresh();
        }

        public static void Open(FrameworkElement source, PitrigPlugin plugin)
        {
            if (open != null)
            {
                open.Activate();
                return;
            }
            open = new ReportWindow(plugin, GetWindow(source));
            open.Closed += (sender, arguments) => open = null;
            open.Show();
        }

        private UIElement Layout()
        {
            var buttons = new StackPanel
            {
                Orientation = Orientation.Horizontal,
                HorizontalAlignment = HorizontalAlignment.Right,
                Margin = new Thickness(16, 8, 16, 16)
            };
            foreach (var button in new Button[] { send, copy, close })
            {
                button.Margin = new Thickness(ButtonGap, 0, 0, 0);
                buttons.Children.Add(button);
            }
            var links = new WrapPanel { Margin = PageParts.RowMargin };
            foreach (var link in new[]
                     {
                         PageParts.Link(UiText.ReportDiscord, Discord),
                         PageParts.Link(UiText.ReportGithub, Issues),
                         PageParts.Link(UiText.ReportPrivacy, Privacy)
                     })
            {
                link.Margin = new Thickness(0, 2, 16, 2);
                links.Children.Add(link);
            }
            var page = PageParts.Stack(PageParts.Text(UiText.ReportIntro), links, form.Content, Spaced(showSent), preview, result);
            page.Margin = new Thickness(16, 8, 16, 8);
            var layout = new DockPanel();
            DockPanel.SetDock(buttons, Dock.Bottom);
            layout.Children.Add(buttons);
            layout.Children.Add(new ScrollViewer { VerticalScrollBarVisibility = ScrollBarVisibility.Auto, Content = page });
            return layout;
        }

        private static UIElement Spaced(FrameworkElement element)
        {
            element.Margin = PageParts.BlockMargin;
            return element;
        }

        private void Refresh()
        {
            var ready = !sending && ReportBody.Ready(form.Request());
            send.IsHitTestVisible = ready;
            send.Opacity = ready ? 1 : DimmedOpacity;
            if (sent) send.Visibility = Visibility.Collapsed;
            copy.Content = UiText.ReportCopy;
            if (preview.Visibility == Visibility.Visible) preview.Text = ReportText.Pretty(ReportBody.Json(Body()));
        }

        private Dictionary<string, object> Body()
        {
            return ReportBody.Build(form.Request(), plugin);
        }

        private void ToggleSent()
        {
            var shown = preview.Visibility == Visibility.Visible;
            preview.Visibility = shown ? Visibility.Collapsed : Visibility.Visible;
            showSent.Content = shown ? UiText.ReportShowSent : UiText.ReportHideSent;
            Refresh();
            if (!shown) Reveal(preview);
        }

        private void KeepSize()
        {
            SizeToContent = SizeToContent.Manual;
            MaxHeight = double.PositiveInfinity;
        }

        private void Reveal(FrameworkElement element)
        {
            Dispatcher.BeginInvoke(new Action(element.BringIntoView), DispatcherPriority.Loaded);
        }

        private async void Send()
        {
            if (sending || sent || endpoint == null || !ReportBody.Ready(form.Request())) return;
            sending = true;
            send.Content = UiText.ReportSending;
            result.Text = string.Empty;
            Refresh();
            ReportAnswer answer;
            try
            {
                var json = ReportBody.Json(Body());
                answer = await Task.Run(() => ReportSender.Send(endpoint, json));
            }
            catch (Exception exception)
            {
                PluginLog.Warn("problem report failed: " + exception.Message);
                answer = new ReportAnswer(ReportOutcome.Failed);
            }
            sending = false;
            send.Content = UiText.ReportSend;
            ShowAnswer(answer);
            Refresh();
            Reveal(result);
        }

        private void ShowAnswer(ReportAnswer answer)
        {
            result.ClearValue(TextBlock.ForegroundProperty);
            switch (answer.Outcome)
            {
                case ReportOutcome.Sent:
                    sent = true;
                    form.Lock();
                    result.Text = UiText.ReportSent(answer.Code);
                    return;
                case ReportOutcome.RateLimited:
                    result.Text = UiText.ReportRateLimited;
                    break;
                case ReportOutcome.TooLarge:
                    result.Text = UiText.ReportTooLarge;
                    break;
                default:
                    result.Text = UiText.ReportFailed;
                    break;
            }
            result.Foreground = PageParts.ProblemBrush;
        }

        private void Copy()
        {
            try
            {
                Clipboard.SetText(ReportText.Plain(Body()));
                copy.Content = UiText.ReportCopied;
            }
            catch (Exception exception) when (exception is ExternalException || exception is ArgumentException)
            {
                result.Text = UiText.ReportCopyFailed;
                result.Foreground = PageParts.ProblemBrush;
                Reveal(result);
            }
        }
    }
}
