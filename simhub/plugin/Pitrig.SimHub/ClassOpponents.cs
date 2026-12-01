using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using GameReaderCommon;

namespace Pitrig.SimHub
{
    internal sealed class ClassOpponents
    {
        private const int NameLength = 16;
        private const double TrendPeriodSeconds = 0.32;
        private const double TrendDeadBand = 0.5;
        private const string RaceSession = "race";
        private const char Separator = '|';

        private string aheadRow;
        private string behindRow;
        private int? trend;
        private double refreshedAt = double.NaN;
        private double trendAt = double.NegativeInfinity;
        private double? lastShare;

        public static bool Covers(FieldComputation computation)
        {
            return computation == FieldComputation.ClassOpponentsAheadRow ||
                   computation == FieldComputation.ClassOpponentsBehindRow ||
                   computation == FieldComputation.ClassOpponentsTrend;
        }

        public object Value(TelemetryState state, FieldComputation computation)
        {
            if (!state.Now.Equals(refreshedAt)) Refresh(state);
            switch (computation)
            {
                case FieldComputation.ClassOpponentsAheadRow:
                    return aheadRow;
                case FieldComputation.ClassOpponentsBehindRow:
                    return behindRow;
                default:
                    return trend;
            }
        }

        private void Refresh(TelemetryState state)
        {
            refreshedAt = state.Now;
            var player = state.Player;
            var opponents = state.Status?.Opponents;
            if (player == null || opponents == null || player.PositionInClass <= 0)
            {
                aheadRow = behindRow = null;
                trend = null;
                lastShare = null;
                return;
            }
            var racing = state.Status.SessionTypeName?.IndexOf(RaceSession, StringComparison.OrdinalIgnoreCase) >= 0;
            var classmates = opponents.Where(car => car.CarClass == player.CarClass && car.PositionInClass > 0).ToList();
            var ahead = classmates.FirstOrDefault(car => car.PositionInClass == player.PositionInClass - 1);
            var behind = classmates.FirstOrDefault(car => car.PositionInClass == player.PositionInClass + 1);
            var sessionBest = opponents.Select(car => Computed.Seconds(car.BestLapTime)).Where(time => time > 0).Min();
            var indices = Standings.ClassIndices(opponents.Where(car => Standings.Place(car) > 0).ToList());
            aheadRow = Row(ahead, player, racing, true, sessionBest, indices);
            behindRow = Row(behind, player, racing, false, sessionBest, indices);
            UpdateTrend(state.Now, ahead, behind);
        }

        private void UpdateTrend(double now, Opponent ahead, Opponent behind)
        {
            if (now - trendAt < TrendPeriodSeconds) return;
            trendAt = now;
            var front = Math.Abs(ahead?.RelativeGapToPlayer ?? double.NaN);
            var back = Math.Abs(behind?.RelativeGapToPlayer ?? double.NaN);
            if (double.IsNaN(front) || double.IsNaN(back) || front + back <= 0)
            {
                trend = null;
                lastShare = null;
                return;
            }
            var share = 100 * back / (front + back);
            if (lastShare != null)
            {
                var change = share - lastShare.Value;
                trend = Math.Abs(change) < TrendDeadBand ? 0 : change > 0 ? 1 : -1;
            }
            lastShare = share;
        }

        private static string Row(Opponent car, Opponent player, bool racing, bool isAhead, double? sessionBest,
            Dictionary<string, int> indices)
        {
            if (car == null) return null;
            var last = Computed.Seconds(car.LastLapTime);
            var best = Computed.Seconds(car.BestLapTime);
            var gap = racing
                ? car.RelativeGapToPlayer
                : best - Computed.Seconds(player.BestLapTime);
            var columns = new[]
            {
                car.PositionInClass.ToString(CultureInfo.InvariantCulture),
                Standings.ShortClass(car.CarClass),
                Name(car.Name),
                Gap(gap, isAhead),
                racing ? Laps(car, player, isAhead) : null,
                Milliseconds(last),
                Milliseconds(best),
                Status(last, sessionBest),
                Status(best, sessionBest),
                car.CarClass != null && indices.TryGetValue(car.CarClass, out var index)
                    ? index.ToString(CultureInfo.InvariantCulture)
                    : null
            };
            return string.Join(Separator.ToString(), columns.Select(cell => cell?.Replace(Separator, '/') ?? string.Empty));
        }

        private static string Gap(double? seconds, bool isAhead)
        {
            if (seconds == null || double.IsNaN(seconds.Value)) return null;
            var magnitude = Math.Abs(seconds.Value);
            var format = magnitude < 10 ? "0.00" : magnitude < 100 ? "0.0" : "0";
            return (isAhead ? "-" : "+") + magnitude.ToString(format, CultureInfo.InvariantCulture);
        }

        private static string Laps(Opponent car, Opponent player, bool isAhead)
        {
            if (car.CurrentLap == null || player.CurrentLap == null) return null;
            var difference = car.CurrentLap.Value - player.CurrentLap.Value;
            return (isAhead ? "+" : "-") + Math.Abs(difference).ToString(CultureInfo.InvariantCulture) + "L";
        }

        private static string Status(double? time, double? sessionBest)
        {
            if (!(time > 0)) return null;
            return sessionBest != null && time <= sessionBest ? "2" : "1";
        }

        private static string Milliseconds(double? seconds)
        {
            return seconds > 0 ? Math.Round(seconds.Value * 1000).ToString(CultureInfo.InvariantCulture) : null;
        }

        private static string Name(string name)
        {
            var words = name?.Split((char[])null, StringSplitOptions.RemoveEmptyEntries);
            if (words == null || words.Length == 0) return null;
            var surname = words[words.Length - 1];
            var text = words.Length > 1 ? words[0].Substring(0, 1).ToUpperInvariant() + ". " + surname : surname;
            return text.Length > NameLength ? text.Substring(0, NameLength) : text;
        }
    }
}
