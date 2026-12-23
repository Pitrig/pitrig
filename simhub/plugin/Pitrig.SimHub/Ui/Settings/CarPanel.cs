using System;
using System.Collections.Generic;
using System.Linq;
using System.Windows;
using System.Windows.Controls;

namespace Pitrig.SimHub
{
    internal sealed class CarPanel : Panel
    {
        private const double Gap = TileGrid.Gap;
        private const double CarFrom = 1020;
        private const double CardWidth = 430;
        private const double NarrowestCard = 340;
        private const double NarrowestCar = 290;
        private const double TyreTrunk = 36;
        private const double FuelTrunk = 62;
        private const double FuelLevel = 424;
        private const double FrontBend = 350;
        private const double RearBend = 340;
        private const double Slant = 14;

        private readonly Leads leads = new Leads();
        private readonly Sketch<bool> car = new Sketch<bool>(CarArt.Picture, CarArt.Picture.Height, true, CarArt.Draw);
        private readonly UIElement[] left;
        private readonly UIElement[] right;
        private double carWidth;
        private int columns;

        public CarPanel(UIElement[] left, UIElement[] right)
        {
            this.left = left;
            this.right = right;
            Children.Add(car);
            Children.Add(leads);
            foreach (var card in left.Concat(right)) Children.Add(card);
        }

        private double Scale => carWidth / CarArt.Picture.Width;

        protected override Size MeasureOverride(Size available)
        {
            var width = available.Width;
            carWidth = width >= CarFrom ? Math.Max(NarrowestCar, Math.Min(CarArt.Picture.Width, width - 2 * CardWidth)) : 0;
            columns = width >= 2 * NarrowestCard + Gap ? 2 : 1;
            car.Visibility = carWidth > 0 ? Visibility.Visible : Visibility.Hidden;
            leads.Visibility = car.Visibility;
            car.Resize(CarArt.Picture.Height * Scale);
            car.Measure(available);
            leads.Measure(available);
            var cell = new Size(ColumnWidth(width), double.PositiveInfinity);
            foreach (var card in left.Concat(right)) card.Measure(cell);
            return new Size(width, columns == 1
                ? HeightOf(left) + Gap + HeightOf(right)
                : Math.Max(car.DesiredSize.Height, Math.Max(HeightOf(left), HeightOf(right))));
        }

        protected override Size ArrangeOverride(Size final)
        {
            var width = ColumnWidth(final.Width);
            var alone = columns == 1;
            var from = Place(left, 0, 0, width, alone ? HeightOf(left) : final.Height);
            var to = Place(right, alone ? 0 : final.Width - width, alone ? HeightOf(left) + Gap : 0, width,
                alone ? HeightOf(right) : final.Height);
            var corner = new Point(width, Math.Max(0, (final.Height - car.Height) / 2));
            car.Arrange(new Rect(corner.X, corner.Y, car.Width, car.Height));
            leads.Show(carWidth > 0 ? Route(corner, from, to) : new List<Lead>());
            leads.Arrange(new Rect(final));
            return final;
        }

        private double ColumnWidth(double width)
        {
            return columns == 1 ? width : (width - (carWidth > 0 ? carWidth : Gap)) / 2;
        }

        private static double HeightOf(UIElement[] cards)
        {
            return cards.Sum(card => card.DesiredSize.Height) + Gap * (cards.Length - 1);
        }

        private static double[] Place(UIElement[] cards, double x, double y, double width, double height)
        {
            var spare = Math.Max(0, height - HeightOf(cards));
            var middles = new double[cards.Length];
            for (var index = 0; index < cards.Length; index += 1)
            {
                var tall = cards[index].DesiredSize.Height + (index == cards.Length - 1 ? spare : 0);
                cards[index].Arrange(new Rect(x, y, width, tall));
                middles[index] = y + tall / 2;
                y += tall + Gap;
            }
            return middles;
        }

        private List<Lead> Route(Point corner, double[] from, double[] to)
        {
            Point At(double x, double y) => new Point(corner.X + x * Scale, corner.Y + y * Scale);
            var front = At(CarArt.FrontTyre.X, CarArt.FrontTyre.Y);
            var rear = At(CarArt.RearTyre.X, CarArt.RearTyre.Y);
            var trunk = At(TyreTrunk, 0).X;
            var slant = Slant * Scale;
            var fuel = At(FuelTrunk, FuelLevel);
            var tank = At(CarArt.Tank.X, CarArt.Tank.Y);
            var end = corner.X + carWidth;
            return new List<Lead>
            {
                new Lead(CarArt.TyreColor, false, new Point(corner.X, from[0]), new Point(trunk, from[0])),
                new Lead(CarArt.TyreColor, false, new Point(corner.X, from[1]), new Point(trunk, from[1])),
                new Lead(CarArt.TyreColor, true, new Point(trunk, Math.Min(from[0], front.Y - slant)),
                    new Point(trunk, rear.Y - slant), new Point(trunk + slant, rear.Y), rear),
                new Lead(CarArt.TyreColor, true, new Point(trunk, front.Y - slant), new Point(trunk + slant, front.Y), front),
                new Lead(CarArt.FuelColor, true, new Point(corner.X, from[2]), new Point(fuel.X, from[2]),
                    new Point(fuel.X, Bend(from[2], fuel.Y, slant)), new Point(fuel.X + slant, fuel.Y), new Point(tank.X, fuel.Y), tank),
                new Lead(CarArt.BrakeColor, true, new Point(end, to[0]), new Point(At(FrontBend, 0).X, to[0]),
                    At(CarArt.FrontBrake.X, CarArt.FrontBrake.Y)),
                new Lead(CarArt.BrakeColor, true, new Point(end, to[1]), new Point(At(RearBend, 0).X, to[1]),
                    At(CarArt.RearBrake.X, CarArt.RearBrake.Y))
            };
        }

        private static double Bend(double from, double level, double slant)
        {
            return Math.Abs(level - from) < slant ? from : level > from ? level - slant : level + slant;
        }
    }
}
