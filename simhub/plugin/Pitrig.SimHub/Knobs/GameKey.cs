using System;
using System.Runtime.InteropServices;

namespace Pitrig.SimHub
{
    internal static class GameKey
    {
        private const uint KeyboardType = 1;
        private const uint ExtendedFlag = 0x1;
        private const uint ReleaseFlag = 0x2;

        public static bool Send(int virtualKey, bool pressed)
        {
            var scanCode = KeyCodes.ToScanCode(virtualKey);
            if (scanCode == 0) return false;
            var flags = pressed ? 0 : ReleaseFlag;
            if (KeyCodes.IsExtended(scanCode)) flags |= ExtendedFlag;
            var input = new Input { Type = KeyboardType };
            input.Data.Keyboard = new KeyboardInput
            {
                VirtualKey = (ushort)virtualKey,
                ScanCode = (ushort)(scanCode & byte.MaxValue),
                Flags = flags
            };
            return SendInput(1, new[] { input }, Marshal.SizeOf(typeof(Input))) == 1;
        }

        [DllImport("user32.dll", SetLastError = true)]
        private static extern uint SendInput(uint count, Input[] inputs, int size);

        [StructLayout(LayoutKind.Sequential)]
        private struct Input
        {
            public uint Type;
            public InputData Data;
        }

        [StructLayout(LayoutKind.Explicit)]
        private struct InputData
        {
            [FieldOffset(0)] public MouseInput Mouse;
            [FieldOffset(0)] public KeyboardInput Keyboard;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct MouseInput
        {
            public int X;
            public int Y;
            public uint MouseData;
            public uint Flags;
            public uint Time;
            public IntPtr ExtraInfo;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct KeyboardInput
        {
            public ushort VirtualKey;
            public ushort ScanCode;
            public uint Flags;
            public uint Time;
            public IntPtr ExtraInfo;
        }
    }
}
