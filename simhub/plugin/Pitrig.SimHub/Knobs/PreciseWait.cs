using System;
using System.Runtime.InteropServices;
using System.Threading;
using Microsoft.Win32.SafeHandles;

namespace Pitrig.SimHub
{
    internal sealed class PreciseWait : IDisposable
    {
        private const uint HighResolution = 0x2;
        private const uint AllAccess = 0x1F0003;
        private const double TicksPerMs = 10000;

        private readonly AutoResetEvent timer = new AutoResetEvent(false);
        private readonly WaitHandle[] handles;
        private readonly bool precise;

        public PreciseWait(WaitHandle wake)
        {
            var handle = CreateWaitableTimerEx(IntPtr.Zero, null, HighResolution, AllAccess);
            precise = handle != IntPtr.Zero;
            if (precise)
            {
                timer.SafeWaitHandle.Dispose();
                timer.SafeWaitHandle = new SafeWaitHandle(handle, true);
            }
            handles = new[] { wake, timer };
        }

        public void For(double milliseconds)
        {
            var due = -(long)(milliseconds * TicksPerMs);
            if (precise && SetWaitableTimer(timer.SafeWaitHandle, ref due, 0, IntPtr.Zero, IntPtr.Zero, false))
            {
                WaitHandle.WaitAny(handles);
            }
            else
            {
                Thread.Sleep(1);
            }
        }

        public void UntilWoken()
        {
            handles[0].WaitOne();
        }

        public void Dispose()
        {
            timer.Dispose();
        }

        [DllImport("kernel32.dll", EntryPoint = "CreateWaitableTimerExW", CharSet = CharSet.Unicode, SetLastError = true)]
        private static extern IntPtr CreateWaitableTimerEx(IntPtr attributes, string name, uint flags, uint access);

        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern bool SetWaitableTimer(SafeWaitHandle timer, ref long due, int period, IntPtr completion,
            IntPtr argument, bool resume);
    }
}
