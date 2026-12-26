using System.Windows;
using System.Windows.Media;

namespace Pitrig.SimHub
{
    internal static class CarArt
    {
        public static readonly Size Picture = new Size(400, 488);
        public static readonly Point FrontTyre = new Point(82, 108);
        public static readonly Point RearTyre = new Point(88, 344);
        public static readonly Point FrontBrake = new Point(282, 112);
        public static readonly Point RearBrake = new Point(282, 368);
        public static readonly Point Tank = new Point(200, 396);
        public static readonly Brush TyreColor = Paint.Solid(0xFF7DDB81);
        public static readonly Brush BrakeColor = Paint.Solid(0xFFFFB067);
        public static readonly Brush FuelColor = Paint.Solid(0xFF6CC0FF);

        private const string Half =
            "M200 26C232 26 262 32 276 52C288 70 294 92 295 120C296 150 293 172 289 196C286 214 286 246 286 276C286 300 297 318 299 346" +
            "C302 380 298 410 290 432C284 448 262 454 200 454C138 454 116 448 110 432C102 410 98 380 101 346C103 318 114 300 114 276" +
            "C114 246 114 214 111 196C107 172 104 150 105 120C106 92 112 70 124 52C138 32 168 26 200 26Z";

        private static readonly Brush Shadow = Paint.Solid(0x47000000);
        private static readonly Brush Paintwork = Paint.Slope(0xFF565B67, 0xFF2C2F36);
        private static readonly Brush Glass = Paint.Slope(0xFF2A3140, 0xFF0F1115);
        private static readonly Brush Roof = Paint.Solid(0xFF3C4049);
        private static readonly Brush Rubber = Paint.Across(0xFF34373E, 0xFF121316);
        private static readonly Brush Lamps = Paint.Solid(0xFFFFF3C9);
        private static readonly Brush Vents = Paint.Solid(0xFF1C1E23);
        private static readonly Brush Stripes = Paint.Solid(0xFFA15CF7);
        private static readonly Brush Mirrors = Paint.Solid(0xFF4A4E58);
        private static readonly Brush Wing = Paint.Solid(0xFF17181C);
        private static readonly Brush Water = Paint.Solid(0xBF3BA7FF);
        private static readonly Brush TankPaper = Paint.Solid(0xFF14202B);
        private static readonly Pen Chrome = Paint.Edge(0xFF9AA0AD, 1.5);
        private static readonly Pen ThinChrome = Paint.Edge(0xFF9AA0AD, 1);
        private static readonly Pen RoofEdge = Paint.Edge(0xFF7D838F, 1);
        private static readonly Pen Splitter = Paint.Edge(0xFF17181C, 3);
        private static readonly Pen Tread = Paint.Edge(0x8C000000, 2);
        private static readonly Pen PlainTyre = Paint.Edge(0xFF0B0C0E, 2.2);
        private static readonly Pen MarkedTyre = Paint.Edge(TyreColor, 2.2);
        private static readonly Pen TankEdge = Paint.Edge(FuelColor, 2);
        private static readonly Pen Pads = Paint.Dashes(Paint.Solid(0xFF8A4A10), 2, 3, 4);

        private static readonly Geometry Body = Geometry.Parse(Half);
        private static readonly Geometry Nose = Geometry.Parse("M128 60C150 44 250 44 272 60");
        private static readonly Geometry Headlights = Geometry.Parse("M120 76C124 64 132 58 144 55L141 68ZM280 76C276 64 268 58 256 55L259 68Z");
        private static readonly Geometry Hood = Geometry.Parse("M156 92L180 140H167L147 98ZM244 92L220 140H233L253 98Z");
        private static readonly Geometry FrontStripes = Geometry.Parse(
            "M190 27H197V181H190ZM203 27H210V181H203ZM190 318H197V453H190ZM203 318H210V453H203Z");
        private static readonly Geometry RoofStripes = Geometry.Parse("M190 231H197V311H190ZM203 231H210V311H203Z");
        private static readonly Geometry Windscreen = Geometry.Parse("M140 194C158 176 242 176 260 194L248 232C236 224 164 224 152 232Z");
        private static readonly Geometry RoofShape = Geometry.Parse("M152 236C166 228 234 228 248 236V306C234 314 166 314 152 306Z");
        private static readonly Geometry SideGlass = Geometry.Parse(
            "M142 202L149 236V298L141 312C137 278 136 236 142 202ZM258 202L251 236V298L259 312C263 278 264 236 258 202Z");
        private static readonly Geometry RearGlass = Geometry.Parse("M153 312C168 320 232 320 247 312L238 338H162Z");
        private static readonly Geometry MirrorShape = Geometry.Parse(
            "M112 206C102 203 95 205 93 211C99 215 106 216 113 214ZM288 206C298 203 305 205 307 211C301 215 294 216 287 214Z");
        private static readonly Geometry FuelLevel = Geometry.Parse(
            "M166 374C178 369 188 379 200 374S222 369 234 374V386A8 8 0 0 1 226 394H174A8 8 0 0 1 166 386Z");

        public static void Draw(Pencil pencil, bool marked)
        {
            pencil.Oval(204, 246, 112, 222, Shadow);
            foreach (var x in new[] { 82, 290 })
            {
                DrawTyre(pencil, x, 88, marked);
                DrawTyre(pencil, x, 344, marked);
            }
            pencil.Shape(Body, Paintwork, Chrome);
            pencil.Shape(Nose, null, Splitter);
            pencil.Shape(Headlights, Lamps);
            pencil.Shape(Hood, Vents);
            pencil.Shape(FrontStripes, Stripes);
            pencil.Shape(Windscreen, Glass, ThinChrome);
            pencil.Shape(RoofShape, Roof, RoofEdge);
            pencil.Shape(RoofStripes, Stripes);
            pencil.Shape(SideGlass, Glass);
            pencil.Shape(RearGlass, Glass);
            pencil.Shape(MirrorShape, Mirrors, ThinChrome);
            if (marked) DrawMarks(pencil);
            pencil.Box(94, 462, 212, 14, 0, Wing, ThinChrome);
            pencil.Box(90, 452, 8, 28, 0, Roof, ThinChrome);
            pencil.Box(302, 452, 8, 28, 0, Roof, ThinChrome);
        }

        private static void DrawTyre(Pencil pencil, double x, double y, bool marked)
        {
            pencil.Box(x, y, 28, 66, 8, Rubber, marked ? MarkedTyre : PlainTyre);
            for (var groove = 0; groove < 4; groove += 1)
            {
                var level = y + 12 + 14 * groove;
                pencil.Context.DrawLine(Tread, new Point(x + 5, level), new Point(x + 23, level));
            }
        }

        private static void DrawMarks(Pencil pencil)
        {
            foreach (var x in new[] { 118, 272 })
            {
                foreach (var y in new[] { 102, 358 })
                {
                    pencil.Box(x, y, 10, 38, 3, BrakeColor);
                    pencil.Context.DrawLine(Pads, new Point(x + 5, y + 5), new Point(x + 5, y + 33));
                }
            }
            pencil.Box(164, 350, 72, 46, 9, TankPaper, TankEdge);
            pencil.Shape(FuelLevel, Water);
        }
    }
}
