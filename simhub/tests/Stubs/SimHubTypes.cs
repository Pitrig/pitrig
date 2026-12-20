using System;
using System.Collections.Generic;

namespace GameReaderCommon
{
    public class GameData
    {
        public string GameName { get; set; }
        public bool GameRunning { get; set; }
        public bool GamePaused { get; set; }
        public bool GameInMenu { get; set; }
        public StatusDataBase NewData { get; set; }
    }

    public class StatusDataBase
    {
        public object RawData { get; set; }
        public object GetRawDataObject() => RawData;

        public string CarId { get; set; }
        public string TrackId { get; set; }
        public string TrackCode { get; set; }
        public string TrackName { get; set; }
        public string TrackConfig { get; set; }
        public double TrackLength { get; set; }
        public double TrackPositionPercent { get; set; }
        public double[] CarCoordinates { get; set; }
        public string SessionTypeName { get; set; }
        public TimeSpan SessionTimeLeft { get; set; }

        public int CompletedLaps { get; set; }
        public int TotalLaps { get; set; }
        public int RemainingLaps { get; set; }
        public TimeSpan CurrentLapTime { get; set; }
        public TimeSpan LastLapTime { get; set; }
        public TimeSpan BestLapTime { get; set; }
        public TimeSpan AllTimeBest { get; set; }
        public bool LapInvalidated { get; set; }
        public int CurrentSectorIndex { get; set; }
        public int SectorsCount { get; set; }
        public TimeSpan? Sector1Time { get; set; }
        public TimeSpan? Sector2Time { get; set; }
        public TimeSpan? Sector1LastLapTime { get; set; }
        public TimeSpan? Sector2LastLapTime { get; set; }
        public TimeSpan? Sector3LastLapTime { get; set; }
        public TimeSpan? Sector1BestTime { get; set; }
        public TimeSpan? Sector2BestTime { get; set; }
        public TimeSpan? Sector3BestTime { get; set; }
        public List<SectorSplit> BestSessionSplits { get; set; }
        public Opponent BestLapSameClassOpponent { get; set; }
        public List<Opponent> Opponents { get; set; }

        public int IsInPit { get; set; }
        public int IsInPitLane { get; set; }
        public int Flag_Checkered { get; set; }

        public double SpeedKmh { get; set; }
        public double Rpms { get; set; }
        public double MaxRpm { get; set; }
        public string Gear { get; set; }
        public double Clutch { get; set; }
        public double Fuel { get; set; }
        public double MaxFuel { get; set; }
        public double CarSettings_MaxRPM { get; set; }
        public double CarSettings_CurrentGearRedLineRPM { get; set; }
        public double CarSettings_MaxFUEL { get; set; }
        public double Turbo { get; set; }
        public double MaxTurbo { get; set; }
        public double TurboBar { get; set; }
        public double MaxTurboBar { get; set; }
        public double ERSPercent { get; set; }
        public int DRSAvailable { get; set; }
        public int DRSEnabled { get; set; }
        public double BrakeBias { get; set; }
        public int EngineMap { get; set; }
        public double? AccelerationHeave { get; set; }
        public double? AccelerationSurge { get; set; }
        public double? AccelerationSway { get; set; }
        public FeedbackData FeedbackData { get; set; }

        public double CarDamage1 { get; set; }
        public double CarDamage2 { get; set; }
        public double CarDamage3 { get; set; }
        public double CarDamage4 { get; set; }
        public double CarDamage5 { get; set; }

        public string TemperatureUnit { get; set; }
        public string TyrePressureUnit { get; set; }
        public double TyrePressureFrontLeft { get; set; }
        public double TyrePressureFrontRight { get; set; }
        public double TyrePressureRearLeft { get; set; }
        public double TyrePressureRearRight { get; set; }
        public double TyreTemperatureFrontLeft { get; set; }
        public double TyreTemperatureFrontRight { get; set; }
        public double TyreTemperatureRearLeft { get; set; }
        public double TyreTemperatureRearRight { get; set; }
        public double TyreTemperatureFrontLeftMiddle { get; set; }
        public double TyreTemperatureFrontRightMiddle { get; set; }
        public double TyreTemperatureRearLeftMiddle { get; set; }
        public double TyreTemperatureRearRightMiddle { get; set; }
        public double BrakeTemperatureFrontLeft { get; set; }
        public double BrakeTemperatureFrontRight { get; set; }
        public double BrakeTemperatureRearLeft { get; set; }
        public double BrakeTemperatureRearRight { get; set; }
    }

    public class Opponent
    {
        public string Id { get; set; }
        public string Name { get; set; }
        public string CarName { get; set; }
        public string CarClass { get; set; }
        public bool IsPlayer { get; set; }
        public bool IsConnected { get; set; }
        public bool? IsCarInGarage { get; set; }
        public int Position { get; set; }
        public int PositionInClass { get; set; }
        public int? LivePosition { get; set; }
        public int? StartPosition { get; set; }
        public int? CurrentLap { get; set; }
        public double? CurrentLapHighPrecision { get; set; }
        public double? TrackPositionPercent { get; set; }
        public double[] Coordinates { get; set; }
        public double? GaptoLeader { get; set; }
        public double? GaptoClassLeader { get; set; }
        public double? GaptoPlayer { get; set; }
        public double? RelativeGapToPlayer { get; set; }
        public int? LapsToLeader { get; set; }
        public int? LapsToClassLeader { get; set; }
        public bool IsCarInPit { get; set; }
        public bool IsCarInPitLane { get; set; }
        public int? CurrentSector { get; set; }
        public double? Speed { get; set; }
        public TimeSpan LastLapTime { get; set; }
        public TimeSpan BestLapTime { get; set; }
    }

    public class SectorSplit
    {
        public int SectorIndex { get; set; }
        public TimeSpan? SplitTime { get; set; }
    }

    public class FeedbackData
    {
        public LocalVelocity LocalVelocity { get; set; }
    }

    public class LocalVelocity
    {
        public double Forward { get; set; }
        public double Lateral { get; set; }
    }
}

namespace SimHub.Plugins
{
    public class PluginManager
    {
        public Dictionary<string, object> Properties { get; } = new Dictionary<string, object>();

        public object GetPropertyValue(string propertyName) =>
            Properties.TryGetValue(propertyName, out var value) ? value : null;
    }
}

namespace Pitrig.SimHub
{
    internal sealed class PitrigPlugin { }
}
