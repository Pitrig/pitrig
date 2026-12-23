using System.Windows;
using System.Windows.Media;

namespace Pitrig.SimHub
{
    internal static class MonitorArt
    {
        private static readonly Size Picture = new Size(220, 160);
        private static readonly Geometry Screen = Geometry.Parse("M3 0H193A3 3 0 0 1 196 3V109A3 3 0 0 1 193 112H3A3 3 0 0 1 0 109V3A3 3 0 0 1 3 0Z");
        private static readonly Brush Case = Paint.Down(0xFF33363E, 0xFF101114);
        private static readonly Pen Rim = Paint.Edge(0xFF5A5F6A, 1.2);
        private static readonly Brush Stand = Paint.Solid(0xFF1B1D21);
        private static readonly Brush Foot = Paint.Solid(0xFF3A3D45);
        private static readonly Brush Off = Paint.Solid(0xFF08090A);
        private static readonly Brush Glare = Paint.Solid(0x0AFFFFFF);
        private static readonly Brush Evening = Paint.Down(0xFF1C2C50, 0xFFB9795A);
        private static readonly Brush Glow = Paint.Down(0x00EE9A55, 0xFFEE9A55);
        private static readonly Brush Sun = Paint.Solid(0xFFFFD9A0);
        private static readonly Brush Hills = Paint.Solid(0xFF2A2740);
        private static readonly Brush Grass = Paint.Solid(0xFF2F4A35);
        private static readonly Brush Asphalt = Paint.Solid(0xFF3B3E46);
        private static readonly Pen Curb = Paint.Edge(0xFFF3F3F3, 4);
        private static readonly Pen Stripes = Paint.Dashes(Paint.Solid(0xFFD93A3A), 4, 7, 7);
        private static readonly Pen Middle = Paint.Edge(0xCCF3F3F3, 2);
        private static readonly Brush Shadow = Paint.Solid(0x66000000);
        private static readonly Brush Body = Paint.Solid(0xFFE2B714);
        private static readonly Brush Dark = Paint.Solid(0xFF14161A);
        private static readonly Pen Wing = Paint.Edge(0xFF14161A, 2.5);
        private static readonly Pen Lamps = Paint.Edge(0xFFFF3B30, 3);

        private static readonly Geometry StandShape = Geometry.Parse("M98 130H122L127 148H93Z");
        private static readonly Geometry HillShape = Geometry.Parse("M0 60C24 46 44 48 66 57S106 47 132 53 172 43 196 51V72H0Z");
        private static readonly Geometry RoadShape = Geometry.Parse("M88 66H108L182 112H14Z");
        private static readonly Geometry CurbShape = Geometry.Parse("M88 66L14 112M108 66L182 112");
        private static readonly Geometry MiddleShape = Geometry.Parse("M98 72V78M98 84V93M98 100V112");
        private static readonly Geometry CarShape = Geometry.Parse("M104 90V83C104 80 106 78.5 108 78L112 72H130L134 78C136 78.5 138 80 138 83V90Z");
        private static readonly Geometry WindowShape = Geometry.Parse("M113.5 73H128.5L131 78H111Z");
        private static readonly Geometry WingShape = Geometry.Parse("M102 71.5H140");
        private static readonly Geometry LampShape = Geometry.Parse("M106 83.5H113M129 83.5H136");

        public static Sketch<bool> Of(double height)
        {
            return new Sketch<bool>(Picture, height, false, Draw);
        }

        private static void Draw(Pencil pencil, bool playing)
        {
            pencil.Shape(StandShape, Stand);
            pencil.Box(74, 146, 72, 6, 3, Foot);
            pencil.Box(4, 2, 212, 128, 9, Case, Rim);
            pencil.Placed(12, 10, 1, () =>
            {
                pencil.Context.PushClip(Screen);
                if (playing) DrawRace(pencil);
                else DrawNothing(pencil);
                pencil.Context.Pop();
            });
        }

        private static void DrawNothing(Pencil pencil)
        {
            pencil.Box(0, 0, 196, 112, 0, Off);
            pencil.Shape(Paint.Slant(120, 112), Glare);
        }

        private static void DrawRace(Pencil pencil)
        {
            pencil.Box(0, 0, 196, 112, 0, Evening);
            pencil.Box(0, 30, 196, 40, 0, Glow);
            pencil.Disc(142, 58, 11, Sun);
            pencil.Shape(HillShape, Hills);
            pencil.Box(0, 66, 196, 46, 0, Grass);
            pencil.Shape(RoadShape, Asphalt);
            pencil.Shape(CurbShape, null, Curb);
            pencil.Shape(CurbShape, null, Stripes);
            pencil.Shape(MiddleShape, null, Middle);
            pencil.Oval(121, 92.5, 20, 3, Shadow);
            pencil.Shape(CarShape, Body);
            pencil.Shape(WindowShape, Dark);
            pencil.Shape(WingShape, null, Wing);
            pencil.Shape(LampShape, null, Lamps);
        }
    }
}
