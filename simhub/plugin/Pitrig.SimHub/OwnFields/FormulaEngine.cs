using System;
using System.Linq;
using System.Reflection;
using SimHub.Plugins;

namespace Pitrig.SimHub
{
    internal sealed class FormulaEngine
    {
        private const string Templating = "SimHub.Plugins.OutputPlugins.Dash.";
        private const string EngineName = Templating + "TemplatingCommon.NCalcEngineBase";
        private const string ExpressionName = Templating + "GLCDTemplating.ExpressionValue";
        private const string InterpreterName = Templating + "GLCDTemplating.Interpreter";
        private const string EvaluateMethod = "ParseValue";
        private const string ErrorsProperty = "ErrorCounter";
        private const string NCalc = "NCalc";
        private const string JavaScript = "Javascript";

        private const BindingFlags OfTheEngine = BindingFlags.Public | BindingFlags.Instance;
        private const string FileAndNetwork = "AllowFileAndNetworkFunctions";
        private const string Logging = "AllowLogging";

        private object engine;
        private MethodInfo evaluate;
        private ConstructorInfo expression;
        private PropertyInfo errors;
        private Type interpreter;
        private object[] arguments;

        public FormulaEngine()
        {
            Look();
        }

        public bool Ready => evaluate != null;

        public object Prepare(OwnField field)
        {
            var language = Enum.Parse(interpreter, field.Source == OwnSource.JavaScript ? JavaScript : NCalc);
            return expression.Invoke(new[] { field.Expression, language });
        }

        public object Evaluate(object formula)
        {
            arguments[0] = formula;
            return evaluate.Invoke(engine, arguments);
        }

        public int Errors(object formula)
        {
            return errors?.GetValue(formula) is int count ? count : 0;
        }

        private void Look()
        {
            try
            {
                Find(typeof(PluginManager).Assembly);
            }
            catch (Exception exception)
            {
                evaluate = null;
                PluginLog.Warn("SimHub's formula engine could not be started: " + exception.GetBaseException().Message);
                return;
            }
            if (evaluate == null) PluginLog.Warn("this SimHub has no formula engine the plugin knows, formulas stay empty");
        }

        private void Find(Assembly simHub)
        {
            var engineType = simHub.GetType(EngineName);
            var expressionType = simHub.GetType(ExpressionName);
            interpreter = simHub.GetType(InterpreterName);
            if (engineType == null || expressionType == null || interpreter == null) return;
            expression = expressionType.GetConstructor(new[] { typeof(string), interpreter });
            var method = engineType.GetMethods()
                .Where(candidate => candidate.Name == EvaluateMethod && !candidate.IsGenericMethod && Takes(candidate, expressionType))
                .OrderBy(candidate => candidate.GetParameters().Length)
                .FirstOrDefault();
            var fileAndNetwork = engineType.GetProperty(FileAndNetwork, OfTheEngine);
            if (expression == null || method == null || fileAndNetwork == null) return;
            errors = expressionType.GetProperty(ErrorsProperty);
            engine = Activator.CreateInstance(engineType);
            fileAndNetwork.SetValue(engine, false);
            engineType.GetProperty(Logging, OfTheEngine)?.SetValue(engine, false);
            arguments = new object[method.GetParameters().Length];
            evaluate = method;
        }

        private static bool Takes(MethodInfo method, Type expressionType)
        {
            var parameters = method.GetParameters();
            return parameters.Length > 0 && parameters[0].ParameterType == expressionType &&
                   parameters.Skip(1).All(parameter => !parameter.ParameterType.IsValueType);
        }
    }
}
