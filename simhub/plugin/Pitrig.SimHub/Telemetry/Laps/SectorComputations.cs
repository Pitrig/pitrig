using System;
using System.Linq;
using GameReaderCommon;

namespace Pitrig.SimHub
{
    internal static class SectorComputations
    {
        internal const string Lmu = TelemetryCatalog.GameLmu;
        private const string Scoring = "DataCorePlugin.GameRawData.PlayerNativeScoring.";
        private const double FinishedLapHoldMs = 6000;
        private const int LastSector = 3;
        private const string RaceSession = "race";

        public static double? Running(TelemetryState state)
        {
            var status = state.Status;
            if (status == null) return null;
            var current = status.CurrentSectorIndex;
            if (current < 1 || current > LastSector) return null;
            double? elapsed = status.CurrentLapTime.TotalSeconds;
            for (var sector = 1; sector < current; sector += 1) elapsed -= Current(state, sector);
            return Milliseconds(elapsed);
        }

        public static double? Box(TelemetryState state, int sector)
        {
            var status = state.Status;
            if (status == null) return null;
            if (HoldingFinishedLap(state)) return Milliseconds(Last(state, sector));
            var current = status.CurrentSectorIndex;
            if (sector < current) return Milliseconds(Current(state, sector));
            return sector == current ? Running(state) : Milliseconds(Last(state, sector));
        }

        public static double? BestTime(TelemetryState state, int sector)
        {
            return state.Status == null ? null : Milliseconds(Best(state, sector));
        }

        public static double? OptimalTime(TelemetryState state)
        {
            if (state.Status == null) return null;
            double total = 0;
            for (var sector = 1; sector <= 3; sector++)
            {
                var best = OptimalSector(state, sector);
                if (best == null) return null;
                total += best.Value;
            }
            return Milliseconds(total);
        }

        public static int? Status(TelemetryState state, int sector)
        {
            var status = state.Status;
            if (status == null) return null;
            if (HoldingFinishedLap(state)) return Grade(state, sector, Last(state, sector), state.Validity.LastLapInvalid);
            if (sector >= status.CurrentSectorIndex) return TimingComputations.StatusNone;
            return Grade(state, sector, Current(state, sector), state.Validity.Invalid(state));
        }

        public static double? Gap(TelemetryState state, int sector)
        {
            var status = state.Status;
            if (status == null || sector < 1 || sector > LastSector) return null;
            var racing = status.SessionTypeName?.IndexOf(RaceSession, StringComparison.OrdinalIgnoreCase) >= 0;
            if (HoldingFinishedLap(state)) return Difference(Last(state, sector), Reference(state, sector, racing, false));
            var current = status.CurrentSectorIndex;
            if (sector == current) return null;
            return sector < current
                ? Difference(Current(state, sector), Reference(state, sector, racing, true))
                : Difference(Last(state, sector), Reference(state, sector, racing, false));
        }

        private static double? Reference(TelemetryState state, int sector, bool racing, bool thisLap)
        {
            if (!racing) return OverallSplit(state.Status, sector) ?? Best(state, sector);
            return thisLap ? Last(state, sector) ?? Best(state, sector) : Best(state, sector);
        }

        private static double? Difference(double? split, double? reference)
        {
            if (split == null) return null;
            return reference == null ? 0 : (split - reference) * 1000;
        }

        private static bool HoldingFinishedLap(TelemetryState state)
        {
            return state.Now - state.LapCompletedAt < FinishedLapHoldMs;
        }

        private static int? Grade(TelemetryState state, int sector, double? seconds, bool? invalid)
        {
            return TimingComputations.Grade(seconds, Best(state, sector), OverallSplit(state.Status, sector), invalid);
        }

        private static double? Current(TelemetryState state, int sector)
        {
            if (sector >= LastSector) return null;
            return TeamLinq.First(state, sector, (shared, index) => TeamLinq.Seconds(shared, "Session.S" + index + "Time"),
                (own, index) => OwnCurrent(own, index));
        }

        private static double? OwnCurrent(TelemetryState state, int sector)
        {
            if (state.GameName == Lmu)
            {
                return sector == 1
                    ? Positive(Scored(state, "mCurSector1"))
                    : Positive(Scored(state, "mCurSector2") - Scored(state, "mCurSector1"));
            }
            return Computed.Seconds(sector == 1 ? state.Status.Sector1Time : state.Status.Sector2Time);
        }

        private static double? Last(TelemetryState state, int sector)
        {
            return TeamLinq.First(state, sector, (shared, index) => TeamLinq.Seconds(shared, "Session.S" + index + "LastTime"),
                (own, index) => OwnLast(own, index));
        }

        internal static double? LmuLastLapSeconds(TelemetryState state)
        {
            return Positive(Scored(state, "mLastLapTime"));
        }

        internal static double? OwnLast(TelemetryState state, int sector)
        {
            if (state.GameName == Lmu)
            {
                switch (sector)
                {
                    case 1:
                        return Positive(Scored(state, "mLastSector1"));
                    case 2:
                        return Positive(Scored(state, "mLastSector2") - Scored(state, "mLastSector1"));
                    default:
                        return Positive(Scored(state, "mLastLapTime") - Scored(state, "mLastSector2"));
                }
            }
            var status = state.Status;
            switch (sector)
            {
                case 1:
                    return Computed.Seconds(status.Sector1LastLapTime);
                case 2:
                    return Computed.Seconds(status.Sector2LastLapTime);
                default:
                    return Computed.Seconds(status.Sector3LastLapTime);
            }
        }

        private static double? Best(TelemetryState state, int sector)
        {
            return TeamLinq.First(state, sector, (shared, index) => TeamLinq.Seconds(shared, "Session.S" + index + "BestTime"),
                (own, index) => OwnBest(own, index));
        }

        private static double? OptimalSector(TelemetryState state, int sector)
        {
            return TeamLinq.First(state, sector, (shared, index) => TeamLinq.Seconds(shared, "Session.S" + index + "BestTime"),
                (own, index) => own.GameName == Lmu
                    ? Faster(own.SectorBests.Best(index), OwnBest(own, index))
                    : OwnBest(own, index));
        }

        private static double? Faster(double? one, double? other)
        {
            return one == null ? other : other == null ? one : Math.Min(one.Value, other.Value);
        }

        private static double? OwnBest(TelemetryState state, int sector)
        {
            if (state.GameName == Lmu)
            {
                switch (sector)
                {
                    case 1:
                        return Positive(Scored(state, "mBestSector1"));
                    case 2:
                        return Positive(Scored(state, "mBestSector2") - Scored(state, "mBestSector1"));
                    default:
                        return Positive(Scored(state, "mBestLapTime") - Scored(state, "mBestSector2"));
                }
            }
            var status = state.Status;
            switch (sector)
            {
                case 1:
                    return Computed.Seconds(status.Sector1BestTime);
                case 2:
                    return Computed.Seconds(status.Sector2BestTime);
                default:
                    return Computed.Seconds(status.Sector3BestTime);
            }
        }

        private static double? OverallSplit(StatusDataBase status, int sector)
        {
            var split = status.BestSessionSplits?.FirstOrDefault(entry => entry.SectorIndex == sector);
            return split == null ? null : Computed.Seconds(split.SplitTime);
        }

        private static double? Scored(TelemetryState state, string name)
        {
            return Computed.Number(state.Manager.GetPropertyValue(Scoring + name));
        }

        private static double? Positive(double? seconds)
        {
            return seconds > 0 ? seconds : null;
        }

        private static double? Milliseconds(double? seconds)
        {
            return seconds * 1000;
        }
    }
}
