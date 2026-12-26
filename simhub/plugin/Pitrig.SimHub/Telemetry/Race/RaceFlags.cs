using System;

namespace Pitrig.SimHub
{
    [Flags]
    internal enum RaceFlags
    {
        None = 0,
        Green = 1 << 0,
        Yellow = 1 << 1,
        Blue = 1 << 2,
        White = 1 << 3,
        Red = 1 << 4,
        Black = 1 << 5,
        Checkered = 1 << 6,
        BlackWhite = 1 << 7,
        BlackOrange = 1 << 8,
        Sector1Yellow = 1 << 9,
        Sector2Yellow = 1 << 10,
        Sector3Yellow = 1 << 11,
        Debris = 1 << 12,
        SlowCar = 1 << 13,
        FinalLap = 1 << 14,
        DoubleYellow = 1 << 15,
        AnySectorYellow = 1 << 16,
        FullCourseYellow = 1 << 17,
        OneToGreen = 1 << 18,
        FurledBlack = 1 << 19,
        Disqualified = 1 << 20
    }
}
