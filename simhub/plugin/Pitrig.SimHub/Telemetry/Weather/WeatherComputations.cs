using System;

namespace Pitrig.SimHub
{
    internal static class WeatherComputations
    {
        private const string Acc = TelemetryCatalog.GameAcc;
        private const string Iracing = TelemetryCatalog.GameIracing;
        private const string Lmu = TelemetryCatalog.GameLmu;
        private const string AccRain = "DataCorePlugin.GameRawData.Graphics.rainIntensity";
        private const string AccRainIn10 = "DataCorePlugin.GameRawData.Graphics.rainIntensityIn10min";
        private const string AccRainIn30 = "DataCorePlugin.GameRawData.Graphics.rainIntensityIn30min";
        private const string AccClock = "DataCorePlugin.GameRawData.Graphics.clock";
        private const string AccGrip = "DataCorePlugin.GameRawData.Graphics.trackGripStatus";
        private const string IracingSkies = "DataCorePlugin.GameRawData.Telemetry.Skies";
        private const string IracingClock = "DataCorePlugin.GameRawData.Telemetry.SessionTimeOfDay";
        private const string IracingWetness = "DataCorePlugin.GameRawData.Telemetry.TrackWetness";
        private const string LmuWetness = "DataCorePlugin.GameRawData.Data.mAvgPathWetness";
        private const string LmuRain = "DataCorePlugin.GameRawData.Data.mRaining";
        private const string LmuCloud = "DataCorePlugin.GameRawData.Data.mDarkCloud";
        private const string LmuClock = "DataCorePlugin.GameRawData.LMUNativeTelemetry.scoring.scoringInfo.mTimeOfDay";
        private const double SecondsPerDay = 86400;
        private const double DayStart = 7 * 3600;
        private const double DayEnd = 21 * 3600;

        private const int RainSteps = 5;
        private const int CloudSteps = 4;
        private const int ClearDay = 0;
        private const int ClearNight = 1;
        private const int Drizzle = 2;
        private const int LightRain = 3;
        private const int MediumRain = 4;
        private const int HeavyRain = 5;
        private const int Storm = 6;
        private const int Cloudy = 7;
        private const int HeavyCloud = 8;
        private const int OvercastDay = 9;
        private const int OvercastNight = 10;

        private const int Optimum = 2;
        private const int Greasy = 3;
        private const int Damp = 4;
        private const int Wet = 5;
        private const int Flooded = 6;

        public static double? Code(TelemetryState state, int minutesAhead)
        {
            if (state.Status == null) return null;
            switch (state.GameName)
            {
                case Acc:
                    var source = minutesAhead >= 30 ? AccRainIn30 : minutesAhead >= 10 ? AccRainIn10 : AccRain;
                    return Rain(Raw(state, source), Daylight(Raw(state, AccClock)));
                case Iracing:
                    return minutesAhead == 0 ? Sky(Raw(state, IracingSkies), Daylight(Raw(state, IracingClock))) : null;
                case Lmu:
                    return minutesAhead == 0
                        ? LmuSky(Raw(state, LmuRain), Raw(state, LmuCloud), Daylight(Raw(state, LmuClock)))
                        : null;
                default:
                    return null;
            }
        }

        public static double? ConditionLevel(TelemetryState state)
        {
            if (state.Status == null) return null;
            switch (state.GameName)
            {
                case Acc:
                    var grip = Raw(state, AccGrip);
                    return grip >= 0 && grip <= Flooded ? grip : null;
                case Iracing:
                    return IracingLevel(Raw(state, IracingWetness));
                case Lmu:
                    return Math.Min(Optimum + LmuWetnessStep(state), Flooded);
                default:
                    return null;
            }
        }

        private static double? Rain(double? intensity, bool day)
        {
            switch ((int?)intensity)
            {
                case 0:
                    return day ? ClearDay : ClearNight;
                case 1:
                    return Drizzle;
                case 2:
                    return LightRain;
                case 3:
                    return MediumRain;
                case 4:
                    return HeavyRain;
                case 5:
                    return Storm;
                default:
                    return null;
            }
        }

        private static double? Sky(double? skies, bool day)
        {
            return skies >= 0 && skies < CloudSteps ? Clouds((int)skies.Value, day) : null;
        }

        private static double? LmuSky(double? rain, double? cloud, bool day)
        {
            if (rain == null) return null;
            if (rain > 0) return Drizzle + Math.Min((int)(rain.Value * RainSteps), RainSteps - 1);
            return Clouds((int)Math.Min(Math.Max(cloud ?? 0, 0) * CloudSteps, CloudSteps - 1), day);
        }

        private static double? Clouds(int step, bool day)
        {
            switch (step)
            {
                case 0:
                    return day ? ClearDay : ClearNight;
                case 1:
                    return day ? Cloudy : OvercastNight;
                case 2:
                    return day ? OvercastDay : OvercastNight;
                default:
                    return HeavyCloud;
            }
        }

        private static double? IracingLevel(double? wetness)
        {
            switch ((int?)wetness)
            {
                case 1:
                    return Optimum;
                case 2:
                    return Greasy;
                case 3:
                case 4:
                    return Damp;
                case 5:
                case 6:
                    return Wet;
                case 7:
                    return Flooded;
                default:
                    return null;
            }
        }

        public static int LmuWetnessStep(TelemetryState state)
        {
            var percent = (Raw(state, LmuWetness) ?? 0) * 100;
            if (percent > 79) return 5;
            if (percent > 59) return 4;
            if (percent > 39) return 3;
            if (percent > 12) return 2;
            return percent > 4 ? 1 : 0;
        }

        private static bool Daylight(double? seconds)
        {
            if (seconds == null || seconds < 0) return true;
            var time = seconds.Value % SecondsPerDay;
            return time >= DayStart && time < DayEnd;
        }

        private static double? Raw(TelemetryState state, string property)
        {
            return Computed.Number(state.Manager?.GetPropertyValue(property));
        }
    }
}
