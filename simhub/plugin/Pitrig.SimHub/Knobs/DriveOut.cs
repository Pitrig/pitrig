namespace Pitrig.SimHub
{
    internal sealed class DriveOut
    {
        private double? left;
        private double? missingSince;
        private bool joining;
        private bool undecided = true;
        private bool parked;
        private bool changed;

        public void Join()
        {
            joining = true;
        }

        public void ChangeCar()
        {
            left = null;
            joining = false;
            Rest(false);
        }

        public bool Happens(KnobReading reading, KnobMoment moment, bool warm)
        {
            missingSince = reading.Level == null ? missingSince ?? moment.At : (double?)null;
            var gone = moment.At - missingSince >= KnobMoment.GoneMs;
            if (gone) left = null;
            if (gone || !reading.Live) Rest(moment.InMenu);
            if (!reading.Live || reading.Level == null) return false;
            if (joining) left = reading.Level;
            if (undecided) changed = !KnobReading.Same(reading.Level, left);
            undecided &= parked && !warm && !joining;
            joining = false;
            parked &= !warm;
            var happens = warm && changed;
            changed &= !warm;
            if (!undecided && !changed) left = reading.Level;
            return happens;
        }

        private void Rest(bool inMenu)
        {
            undecided = true;
            parked |= inMenu;
        }
    }
}
