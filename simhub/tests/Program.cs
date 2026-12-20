using System;
using System.Linq;

namespace Pitrig.SimHub.Tests
{
    internal static class Program
    {
        private static int Main()
        {
            var failed = 0;
            foreach (var scenario in FuelScenarios.All.Concat(LapScenarios.All).Concat(StandingsScenarios.All))
            {
                try
                {
                    scenario.Run();
                    Console.WriteLine("ok - " + scenario.Name);
                }
                catch (Exception failure)
                {
                    failed++;
                    var reason = failure is ScenarioFailure ? failure.Message : failure.ToString();
                    Console.WriteLine("not ok - " + scenario.Name + ": " + reason);
                }
            }
            Console.WriteLine(failed == 0 ? "every scenario passes" : failed + " scenarios fail");
            return failed == 0 ? 0 : 1;
        }
    }
}
