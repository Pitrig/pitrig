using System;
using System.Globalization;

namespace Pitrig.SimHub
{
    internal static class Computed
    {
        public static object Evaluate(TelemetryState state, FieldComputation computation)
        {
            if (WheelAverages.Covers(computation)) return state.Averages.Mean(state, computation);
            if (TyreTemperatures.Covers(computation)) return TyreTemperatures.Live(state, computation);
            if (Standings.Covers(computation)) return state.Standings.Value(state, computation);
            if (ClassOpponents.Covers(computation)) return state.ClassOpponents.Value(state, computation);
            if (TrackMaps.Covers(computation)) return state.Maps.Value(state, computation);
            if (TemperatureGrades.Covers(computation)) return TemperatureGrades.Grade(state, computation);
            if (TyreStates.Covers(computation)) return TyreStates.SlipState(state, computation);
            if (TyreHolds.Covers(computation)) return TyreHolds.Evaluate(state, computation);
            if (UnitComputations.Covers(computation)) return UnitComputations.Code(state, computation);
            var status = state.Status;
            switch (computation)
            {
                case FieldComputation.RpmPercent:
                    return CarComputations.RpmPercent(status);
                case FieldComputation.ShiftRpm:
                    return state.Shifts.Rpm;
                case FieldComputation.ShiftPercent:
                    return state.Shifts.Percent;
                case FieldComputation.ShiftProgress:
                    return state.Shifts.Progress;
                case FieldComputation.RedlineReached:
                    return state.Shifts.Reached;
                case FieldComputation.TurboPressure:
                    return CarComputations.TurboPressure(state);
                case FieldComputation.BrakeBias:
                    return VehicleSettings.BrakeBias(state);
                case FieldComputation.TractionControlLevel:
                    return VehicleSettings.TractionControlLevel(state);
                case FieldComputation.AbsLevel:
                    return VehicleSettings.AbsLevel(state);
                case FieldComputation.EngineMap:
                    return VehicleSettings.EngineMap(state);
                case FieldComputation.ErsDeployMode:
                    return VehicleSettings.ErsDeployMode(state);
                case FieldComputation.ErsDeployIndex:
                    return VehicleSettings.ErsDeployIndex(state);
                case FieldComputation.ErsRecoveryMode:
                    return VehicleSettings.ErsRecoveryMode(state);
                case FieldComputation.ErsPercent:
                    return VehicleSettings.ErsPercent(state);
                case FieldComputation.DrsAvailable:
                    return VehicleSettings.DrsAvailable(state);
                case FieldComputation.DrsActive:
                    return VehicleSettings.DrsActive(state);
                case FieldComputation.DrsState:
                    return VehicleSettings.DrsState(state);
                case FieldComputation.FlashingLights:
                    return VehicleSettings.FlashingLights(state);
                case FieldComputation.DamageFront:
                    return ConditionComputations.DamageGrade(state, 0);
                case FieldComputation.DamageRear:
                    return ConditionComputations.DamageGrade(state, 1);
                case FieldComputation.DamageLeft:
                    return ConditionComputations.DamageGrade(state, 2);
                case FieldComputation.DamageRight:
                    return ConditionComputations.DamageGrade(state, 3);
                case FieldComputation.DamageRepairTime:
                    return ConditionComputations.RepairTime(state);
                case FieldComputation.DamageRepairFront:
                    return ConditionComputations.ZoneRepairTime(state, 0);
                case FieldComputation.DamageRepairRear:
                    return ConditionComputations.ZoneRepairTime(state, 1);
                case FieldComputation.DamageRepairLeft:
                    return ConditionComputations.ZoneRepairTime(state, 2);
                case FieldComputation.DamageRepairRight:
                    return ConditionComputations.ZoneRepairTime(state, 3);
                case FieldComputation.DamageHits:
                    return state.Hits.Shown(state.Now);
                case FieldComputation.FlagBits:
                    return FlagBits.Value(state);
                case FieldComputation.CarsAlongside:
                    return CarsAlongside.Bits(state);
                case FieldComputation.StartLights:
                    return state.Status == null ? null : state.Lights.Code;
                case FieldComputation.TrackCondition:
                    return ConditionComputations.TrackCondition(state);
                case FieldComputation.TrackConditionLevel:
                    return WeatherComputations.ConditionLevel(state);
                case FieldComputation.WeatherCode:
                    return WeatherComputations.Code(state, 0);
                case FieldComputation.WeatherCode10:
                    return WeatherComputations.Code(state, 10);
                case FieldComputation.WeatherCode30:
                    return WeatherComputations.Code(state, 30);
                case FieldComputation.TyreCompound:
                    return TyreStates.Compound(state);
                case FieldComputation.GearNumber:
                    return CarComputations.GearNumber(status);
                case FieldComputation.GForceLongitudinal:
                    return CarComputations.GForce(status?.AccelerationSurge);
                case FieldComputation.GForceLateral:
                    return CarComputations.GForce(status?.AccelerationSway);
                case FieldComputation.GForceVertical:
                    return CarComputations.GForce(status?.AccelerationHeave);
                case FieldComputation.SlipAngle:
                    return CarComputations.SlipAngle(status);
                case FieldComputation.EstimatedLapTime:
                    return TimingComputations.EstimatedLapTime(state);
                case FieldComputation.LiveDelta:
                    return TimingComputations.LiveDelta(state);
                case FieldComputation.AllTimeLiveDelta:
                    return TimingComputations.AllTimeLiveDelta(state);
                case FieldComputation.SessionBestLap:
                    return TimingComputations.SessionBestLap(status);
                case FieldComputation.SessionBestDelta:
                    return TimingComputations.SessionBestDelta(state);
                case FieldComputation.LastLapDeltaBest:
                    return TimingComputations.LastLapDeltaBest(state);
                case FieldComputation.DeltaStatus:
                    return TimingComputations.DeltaStatus(state);
                case FieldComputation.LastLapStatus:
                    return state.Result.LastLapStatus(state);
                case FieldComputation.BestLapStatus:
                    return state.Result.BestLapStatus(state);
                case FieldComputation.EstimateBasis:
                    return LapEstimates.Basis(state);
                case FieldComputation.EstimateDisplay:
                    return LapEstimates.DisplayMilliseconds(state);
                case FieldComputation.SectorStatus1:
                    return SectorComputations.Status(state, 1);
                case FieldComputation.SectorStatus2:
                    return SectorComputations.Status(state, 2);
                case FieldComputation.SectorStatus3:
                    return SectorComputations.Status(state, 3);
                case FieldComputation.SectorGap1:
                    return SectorComputations.Gap(state, 1);
                case FieldComputation.SectorGap2:
                    return SectorComputations.Gap(state, 2);
                case FieldComputation.SectorGap3:
                    return SectorComputations.Gap(state, 3);
                case FieldComputation.SectorTime:
                    return SectorComputations.Running(state);
                case FieldComputation.SectorBox1:
                    return SectorComputations.Box(state, 1);
                case FieldComputation.SectorBox2:
                    return SectorComputations.Box(state, 2);
                case FieldComputation.SectorBox3:
                    return SectorComputations.Box(state, 3);
                case FieldComputation.SectorBest1:
                    return SectorComputations.BestTime(state, 1);
                case FieldComputation.SectorBest2:
                    return SectorComputations.BestTime(state, 2);
                case FieldComputation.SectorBest3:
                    return SectorComputations.BestTime(state, 3);
                case FieldComputation.OptimalLapTime:
                    return SectorComputations.OptimalTime(state);
                case FieldComputation.SectorDelta:
                    return state.Sectors.Delta;
                case FieldComputation.LapValid:
                    return state.Validity.Valid(state);
                case FieldComputation.LapInvalid:
                    return state.Validity.Invalid(state);
                case FieldComputation.LapsRemaining:
                    return TimingComputations.LapsRemaining(state);
                case FieldComputation.DistanceRemaining:
                    return TimingComputations.DistanceRemaining(status);
                case FieldComputation.GameCode:
                    return SessionComputations.GameCode(state);
                case FieldComputation.LaunchState:
                    return SessionComputations.LaunchState(state);
                case FieldComputation.TimedSession:
                    return SessionComputations.ShownAsTimed(state);
                case FieldComputation.SessionType:
                    return SessionComputations.SessionType(state);
                case FieldComputation.SessionKind:
                    return SessionComputations.Kind(state);
                case FieldComputation.FlagPrimary:
                    return FlagBits.Primary(state);
                case FieldComputation.PenaltyActive:
                    return state.Penalties.Active(state);
                case FieldComputation.PenaltyType:
                    return state.Penalties.Type(state);
                case FieldComputation.CheckeredShown:
                    return status == null ? (bool?)null : state.Finish.CheckeredShown;
                case FieldComputation.ClassPosition:
                    return state.Result.ClassPosition(state);
                case FieldComputation.ClassPositionsGained:
                    return state.Result.ClassPositionsGained(state);
                case FieldComputation.GapAhead:
                    return RaceComputations.NeighbourGap(state, -1);
                case FieldComputation.GapBehind:
                    return RaceComputations.NeighbourGap(state, 1);
                case FieldComputation.GapLeader:
                    return RaceComputations.LeaderGap(state);
                case FieldComputation.StartingPosition:
                    return RaceComputations.StartingPosition(state);
                case FieldComputation.PositionsGained:
                    return RaceComputations.PositionsGained(state);
                case FieldComputation.FuelRequired:
                    return FuelComputations.Required(state);
                case FieldComputation.FuelLapsRemaining:
                    return FuelComputations.LapsRemaining(state);
                case FieldComputation.FuelTimeRemaining:
                    return FuelComputations.TimeRemaining(state);
                case FieldComputation.FuelToAdd:
                    return FuelComputations.ToAdd(state);
                case FieldComputation.FuelAtFinish:
                    return FuelComputations.AtFinish(state);
                case FieldComputation.FuelPitNow:
                    return FuelComputations.PitNow(state);
                case FieldComputation.FuelAverageHeld:
                    return FuelComputations.AverageHeld(state);
                case FieldComputation.EnergyLapsRemaining:
                    return state.Energy.LapsRemaining(state);
                case FieldComputation.VirtualEnergyLastLap:
                    return state.Energy.LastLapPercent(state);
                case FieldComputation.PitStopTime:
                    return state.PitStops.LastMs;
                case FieldComputation.StintTime:
                    return status == null ? null : (double?)state.Stint.TimeMs;
                case FieldComputation.StintLap:
                    return status == null ? null : (double?)state.Stint.Lap(status.CompletedLaps);
                case FieldComputation.InputButtons:
                    return state.Inputs.TakeButtons();
                case FieldComputation.InputSwitch:
                    return state.Inputs.Position(null);
                default:
                    return null;
            }
        }

        public static double? Number(object value)
        {
            if (value == null) return null;
            try
            {
                return Convert.ToDouble(value, FieldReader.Culture);
            }
            catch (Exception exception) when (exception is FormatException || exception is InvalidCastException)
            {
                return null;
            }
        }

        public static bool? Switch(object value)
        {
            return value == null ? (bool?)null : Number(value) is double number && Math.Abs(number) > 0;
        }

        public static bool? Reported(object value)
        {
            return Number(value) is double number && number >= 0 ? number > 0 : (bool?)null;
        }

        public static double? Positive(double? value)
        {
            return value > 0 ? value : null;
        }

        public static int Integer(object value)
        {
            return int.TryParse(value?.ToString(), NumberStyles.Any, CultureInfo.InvariantCulture, out var number)
                ? number
                : 0;
        }

        public static double? Seconds(TimeSpan value)
        {
            return value > TimeSpan.Zero ? value.TotalSeconds : (double?)null;
        }

        public static double? Seconds(TimeSpan? value)
        {
            return value.HasValue ? Seconds(value.Value) : null;
        }
    }
}
