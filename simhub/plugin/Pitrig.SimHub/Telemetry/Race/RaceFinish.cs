namespace Pitrig.SimHub
{
    internal sealed class RaceFinish
    {
        private const string Checkered = "Flag.Checkered";
        private const double DecideAfter = 0.5;

        private bool flagWasOn = true;
        private double flagAt = double.NaN;
        private double decideAt = double.NaN;
        private double decideFrom;
        private int decideCount;
        private bool leaderCrossed;

        public bool CheckeredShown { get; private set; }

        public bool Finished { get; private set; }

        public int FinishCount { get; private set; }

        public void Reset()
        {
            flagWasOn = true;
            flagAt = double.NaN;
            decideAt = double.NaN;
            CheckeredShown = false;
            Finished = false;
            FinishCount = 0;
        }

        public void Update(TelemetryState state, bool race, bool? timed)
        {
            var progress = state.Progress;
            var now = state.Clock.Seconds;
            var flag = FlagOn(state);
            if (flag && !flagWasOn && !(race && progress.Count == 0) && !CheckeredShown)
            {
                CheckeredShown = true;
                flagAt = now;
            }
            flagWasOn = flag;
            if (Finished) return;
            if (progress.Counted) AtLine(state, timed, now);
            var leaderLine = state.Leader.RawLineAt;
            if (leaderLine >= decideFrom && leaderLine <= decideAt) leaderCrossed = true;
            if (now >= decideAt) Decide(state.Leader);
        }

        private void AtLine(TelemetryState state, bool? timed, double now)
        {
            var progress = state.Progress;
            var start = progress.CrossingStart;
            var clockOut = timed != true || state.Clock.OutBy(start);
            var total = SessionComputations.TotalLaps(state.Status);
            var lapLimit = timed == false && total > 0 && progress.Count >= total;
            if (lapLimit || CheckeredShown && flagAt < start && clockOut)
            {
                Finish(progress.Count);
                return;
            }
            decideAt = clockOut ? now + DecideAfter : double.NaN;
            decideFrom = start;
            decideCount = progress.Count;
            leaderCrossed = false;
        }

        private void Decide(LeaderFinish leader)
        {
            var until = decideAt;
            decideAt = double.NaN;
            if (!CheckeredShown || flagAt < decideFrom || flagAt > until) return;
            if (!(leader.HolderIsCar && !leader.FinishedBefore(decideFrom) && leaderCrossed)) Finish(decideCount);
        }

        private void Finish(int count)
        {
            Finished = true;
            FinishCount = count;
            decideAt = double.NaN;
        }

        private static bool FlagOn(TelemetryState state)
        {
            return TeamLinq.First(state, Checkered, (current, name) => TeamLinq.Switch(current, name),
                (current, name) => current.Status.Flag_Checkered > 0) == true;
        }
    }
}
