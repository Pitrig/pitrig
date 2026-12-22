using System;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;

namespace Pitrig.SimHub
{
    internal class Tile : Button
    {
        private const double Corner = 10;
        private const double Line = 1.5;

        private static readonly Brush Resting = KnobLook.Veil(0x22);
        private static readonly Brush Pointed = KnobLook.Veil(0x44);
        private static readonly ControlTemplate Frame = Framed();

        private readonly bool bare;

        public Tile(object content, Action press, bool bare = false)
        {
            this.bare = bare;
            OverridesDefaultStyle = true;
            Template = Frame;
            Content = content;
            Cursor = Cursors.Hand;
            Padding = new Thickness(10, 7, 10, 7);
            BorderThickness = new Thickness(Line);
            HorizontalContentAlignment = HorizontalAlignment.Left;
            VerticalContentAlignment = VerticalAlignment.Center;
            Click += (sender, arguments) => press();
            Mark(null);
        }

        public void Mark(Brush accent)
        {
            BorderBrush = accent ?? Brushes.Transparent;
            Paint();
        }

        protected override void OnMouseEnter(MouseEventArgs arguments)
        {
            base.OnMouseEnter(arguments);
            Paint();
        }

        protected override void OnMouseLeave(MouseEventArgs arguments)
        {
            base.OnMouseLeave(arguments);
            Paint();
        }

        private void Paint()
        {
            var plain = bare && ReferenceEquals(BorderBrush, Brushes.Transparent);
            Background = IsMouseOver ? Pointed : plain ? Brushes.Transparent : Resting;
        }

        private static ControlTemplate Framed()
        {
            var content = new FrameworkElementFactory(typeof(ContentPresenter));
            content.SetValue(HorizontalAlignmentProperty, new TemplateBindingExtension(HorizontalContentAlignmentProperty));
            content.SetValue(VerticalAlignmentProperty, new TemplateBindingExtension(VerticalContentAlignmentProperty));
            var border = new FrameworkElementFactory(typeof(Border));
            border.SetValue(Border.CornerRadiusProperty, new CornerRadius(Corner));
            border.SetValue(Border.BackgroundProperty, new TemplateBindingExtension(BackgroundProperty));
            border.SetValue(Border.BorderBrushProperty, new TemplateBindingExtension(BorderBrushProperty));
            border.SetValue(Border.BorderThicknessProperty, new TemplateBindingExtension(BorderThicknessProperty));
            border.SetValue(Border.PaddingProperty, new TemplateBindingExtension(PaddingProperty));
            border.AppendChild(content);
            var template = new ControlTemplate(typeof(Tile)) { VisualTree = border };
            template.Seal();
            return template;
        }
    }
}
