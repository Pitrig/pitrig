using System;

namespace Pitrig.SimHub
{
    internal sealed class RaceTarget
    {
        private const string Iracing = TelemetryCatalog.GameIracing;
        private const string AssettoCorsa = TelemetryCatalog.GameAc;
        private const string IracingLapsRemaining = "DataCorePlugin.GameRawData.Telemetry.SessionLapsRemain";
        private const double IracingUnlimitedLaps = 32767;
        private const double TimerAtZero = 0.05;
        internal const int SlowStartLaps = 1;

        private readonly JumpFilter fuelLaps = new JumpFilter();

        public double? Laps { get; private set; }

        public double? FuelLaps { get; private set; }

        public void Reset()
        {
            fuelLaps.Reset();
            Laps = null;
            FuelLaps = null;
        }

        public void Update(TelemetryState state, bool race, bool? timed)
        {
            var progress = state.Progress;
            var target = Target(state, race, timed, out var iracingLaps);
            Laps = target == null ? (double?)null : Math.Max(target.Value - progress.Count, 0);
            var left = target == null ? (double?)null : Math.Max(0, target.Value - progress.Progress);
            var filtered = fuelLaps.Update(left, state.Clock.Seconds);
            FuelLaps = state.Finish.Finished ? 0 : iracingLaps ?? filtered;
        }

        private static double? Target(TelemetryState state, bool race, bool? timed, out double? iracingLaps)
        {
            iracingLaps = null;
            var progress = state.Progress;
            var finish = state.Finish;
            var count = progress.Count;
            if (finish.Finished) return finish.FinishCount;
            if (finish.CheckeredShown || state.Leader.Finished) return count + 1;
            if (timed == false) return LapRace(state, count, out iracingLaps);
            if (timed != true) return null;
            if (progress.BeforeStart && !progress.StartSeen && (progress.Timer > TimerAtZero || state.GameName == AssettoCorsa)) return null;
            return state.Leader.Target ?? Own(state, race, count);
        }

        private static double? LapRace(TelemetryState state, int count, out double? iracingLaps)
        {
            iracingLaps = null;
            if (state.GameName == Iracing)
            {
                var remaining = Computed.Number(state.Manager.GetPropertyValue(IracingLapsRemaining));
                iracingLaps = remaining < IracingUnlimitedLaps ? remaining : state.Status.RemainingLaps;
                return count + iracingLaps;
            }
            var total = SessionComputations.TotalLaps(state.Status);
            return total > 0 ? state.Leader.Target ?? total : (double?)null;
        }

        private static double? Own(TelemetryState state, bool race, int count)
        {
            var lap = race && count <= SlowStartLaps
                ? Computed.Seconds(state.Status.AllTimeBest) ?? TimingComputations.LapSeconds(state)
                : TimingComputations.LapSeconds(state);
            if (!(lap > 0)) return null;
            var progress = state.Progress;
            var length = lap.Value;
            var extra = race && !state.Leader.HolderIsPlayer ? length : 0;
            var driven = progress.TimerTrusted ? progress.Elapsed : (progress.Progress - count) * length;
            var toLine = progress.BeforeStart ? length : Math.Max(length - driven, 0);
            return count + 1 + Math.Ceiling(Math.Max(state.Clock.Extended + extra - toLine, 0) / length);
        }
    }
}
