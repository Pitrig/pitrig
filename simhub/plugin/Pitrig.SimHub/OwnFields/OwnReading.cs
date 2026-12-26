using System;
using System.Linq;
using System.Threading;
using SimHub.Plugins;

namespace Pitrig.SimHub
{
    internal sealed class OwnReading
    {
        public const string MissingProperty = "missing";
        public const string RefusedFormula = "refused";
        public const string NoEngine = "engine";
        public const string FailedFormula = "failed";
        public const string SlowFormula = "slow";
        public const string WrongType = "type:";
        public const string WrongFormula = "formula:";

        private const double RestAfterMs = 3000;
        private const double StoppedForMs = 60000;
        private const double LongestStopMs = 3600000;
        private const double RestPerCost = 10;

        private static readonly string[] GameData = { "DataCorePlugin.GameData.", "DataCorePlugin.GameRawData." };

        private readonly OwnField field;
        private volatile bool asked = true;
        private volatile bool taken;
        private volatile string text;
        private volatile string problem;
        private volatile int costMs;
        private FormulaEngine preparedBy;
        private object formula;
        private Thread stuck;
        private double lastMs;
        private int errors;
        private int stops;
        private double askedAt;
        private double dueAt;

        public OwnReading(OwnField field)
        {
            this.field = field;
            NeedsEngine = field.IsFormula && !field.Refused;
        }

        public string Problem => problem;

        public bool NeedsEngine { get; }

        public string Ask()
        {
            asked = true;
            return text;
        }

        public bool Rests(double now)
        {
            if (asked) askedAt = now;
            asked = false;
            return now - askedAt > RestAfterMs && !IsHeldBack(now);
        }

        public bool IsDue(double now)
        {
            if (now < dueAt + RestPerCost * costMs || stuck?.IsAlive == true) return false;
            dueAt = Math.Max(dueAt + FieldIntervals.Of(field.Rate), now);
            return true;
        }

        public (string Text, string Problem) Read(PluginManager manager, PropertyNames names, double now, bool playing)
        {
            if (field.Refused) return (null, RefusedFormula);
            try
            {
                var value = manager.GetPropertyValue(field.Expression);
                if (value == null && !names.Know(manager, field.Expression, now)) return (null, MissingProperty);
                return playing || !IsLeftByTheGame() ? Outcome(value) : (null, null);
            }
            catch (Exception exception)
            {
                return Failed(exception);
            }
        }

        public (string Text, string Problem) Evaluate(FormulaEngine engine)
        {
            try
            {
                return engine.Ready ? Evaluated(engine) : (null, NoEngine);
            }
            catch (Exception exception)
            {
                return Failed(exception);
            }
        }

        public void Show((string Text, string Problem) outcome)
        {
            if (!string.Equals(text, outcome.Text, StringComparison.Ordinal)) text = outcome.Text;
            if (!string.Equals(problem, outcome.Problem, StringComparison.Ordinal)) problem = outcome.Problem;
        }

        public void Take()
        {
            taken = true;
        }

        public void Finish((string Text, string Problem) outcome, double tookMs)
        {
            taken = false;
            costMs = (int)Math.Min(lastMs, tookMs);
            lastMs = tookMs;
            stops = 0;
            Show(outcome);
        }

        public void Stop(double now, Thread thread)
        {
            dueAt = now + Math.Min(StoppedForMs * Math.Pow(2, stops), LongestStopMs);
            stops += 1;
            stuck = thread;
            taken = false;
            Show((null, SlowFormula));
        }

        private bool IsHeldBack(double now)
        {
            return taken || (stops > 0 && (now < dueAt || stuck.IsAlive));
        }

        private bool IsLeftByTheGame()
        {
            return GameData.Any(prefix => field.Expression.StartsWith(prefix, StringComparison.OrdinalIgnoreCase));
        }

        private (string Text, string Problem) Evaluated(FormulaEngine engine)
        {
            if (!ReferenceEquals(engine, preparedBy))
            {
                formula = engine.Prepare(field);
                preparedBy = engine;
                errors = 0;
            }
            var value = engine.Evaluate(formula);
            var counted = engine.Errors(formula);
            if (value == null && counted > errors) return (null, FailedFormula);
            if (value != null) errors = counted;
            return Outcome(value);
        }

        private (string Text, string Problem) Outcome(object value)
        {
            var read = OwnText.Of(field.Letter, value);
            var fits = read != null || OwnText.IsEmpty(field.Letter, value);
            return (read, fits ? null : WrongType + OwnText.Line(value));
        }

        private static (string Text, string Problem) Failed(Exception exception)
        {
            return (null, WrongFormula + exception.GetBaseException().Message);
        }
    }
}
