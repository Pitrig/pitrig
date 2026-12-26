using System;
using System.Collections.Generic;
using System.Text;
using System.Threading;

namespace Pitrig.SimHub
{
    internal sealed partial class BoardSession
    {
        private const string GameRunning = "session.game_running";

        private static readonly int GameRunningField =
            Array.FindIndex(TelemetryCatalog.Fields, field => field.Name == GameRunning);

        private List<string> ReadLines()
        {
            lines.Clear();
            int count;
            var heard = false;
            while ((count = serial.Read(input)) > 0)
            {
                assembler.Feed(input, count, lines);
                heard = true;
            }
            if (heard) spokeUp |= !assembler.MayStart(ControlProtocol.ControlPrefix) || lines.Exists(Unasked);
            return lines;
        }

        private static bool Unasked(string line)
        {
            return !line.StartsWith(ControlProtocol.ControlPrefix, StringComparison.Ordinal);
        }

        private void SayNoGameRuns()
        {
            if (Array.IndexOf(Fields, GameRunningField) < 0) return;
            Add(OwnSlots.WireId(GameRunningField), "0");
            Flush();
        }

        private void Send(string text)
        {
            Append(text);
            Flush();
        }

        private void Append(string text)
        {
            var count = Encoding.ASCII.GetByteCount(text);
            if (length + count > output.Length) Flush();
            length += Encoding.ASCII.GetBytes(text, 0, text.Length, output, length);
        }

        private void Flush()
        {
            if (length == 0) return;
            var started = clock.Elapsed.TotalMilliseconds;
            serial.Write(output, length);
            PluginTrace.Write(PortName, length, clock.Elapsed.TotalMilliseconds - started);
            Interlocked.Add(ref bytesSent, length);
            length = 0;
        }
    }
}
