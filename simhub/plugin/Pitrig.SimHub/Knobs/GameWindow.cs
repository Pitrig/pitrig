using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;

namespace Pitrig.SimHub
{
    internal sealed class GameWindow
    {
        private const uint LimitedInformation = 0x1000;
        private const int LongestPath = 1024;

        private readonly HashSet<string> processes;
        private IntPtr window;
        private bool belongs;

        public GameWindow(IEnumerable<string> processes)
        {
            this.processes = new HashSet<string>(processes, StringComparer.OrdinalIgnoreCase);
        }

        public bool InFront
        {
            get
            {
                var front = GetForegroundWindow();
                if (front == window) return belongs;
                window = front;
                belongs = front != IntPtr.Zero && processes.Contains(ProcessOf(front));
                return belongs;
            }
        }

        private static string ProcessOf(IntPtr front)
        {
            GetWindowThreadProcessId(front, out var id);
            var process = OpenProcess(LimitedInformation, false, id);
            if (process == IntPtr.Zero) return string.Empty;
            try
            {
                var path = new StringBuilder(LongestPath);
                var length = path.Capacity;
                return QueryFullProcessImageName(process, 0, path, ref length)
                    ? Path.GetFileNameWithoutExtension(path.ToString())
                    : string.Empty;
            }
            finally
            {
                CloseHandle(process);
            }
        }

        [DllImport("user32.dll")]
        private static extern IntPtr GetForegroundWindow();

        [DllImport("user32.dll")]
        private static extern uint GetWindowThreadProcessId(IntPtr window, out uint process);

        [DllImport("kernel32.dll")]
        private static extern IntPtr OpenProcess(uint access, bool inherit, uint process);

        [DllImport("kernel32.dll", EntryPoint = "QueryFullProcessImageNameW", CharSet = CharSet.Unicode)]
        private static extern bool QueryFullProcessImageName(IntPtr process, uint flags, StringBuilder path, ref int length);

        [DllImport("kernel32.dll")]
        private static extern bool CloseHandle(IntPtr handle);
    }
}
