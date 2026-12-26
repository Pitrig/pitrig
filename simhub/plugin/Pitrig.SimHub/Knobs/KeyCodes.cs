using System.Collections.Generic;
using System.Globalization;
using System.Runtime.InteropServices;
using System.Text;

namespace Pitrig.SimHub
{
    internal static class KeyCodes
    {
        private const uint ToExtendedScanCode = 4;
        private const int ExtendedCode = 0x80;
        private const int ExtendedPrefix = 0xE000;
        private const uint ToVirtualKey = 3;
        private const int ScanCodeShift = 16;
        private const int ExtendedBit = 1 << 24;
        private const int LongestName = 64;
        private const int FirstFunctionKey = 0x70;
        private const int LastFunctionKey = 0x87;
        private const string FunctionKey = "F";

        private static readonly HashSet<int> Navigation = new HashSet<int>
        {
            0x21, 0x22, 0x23, 0x24, 0x25, 0x26, 0x27, 0x28, 0x2D, 0x2E
        };

        private static readonly Dictionary<int, int> NumericPad = new Dictionary<int, int>
        {
            { 0x52, 0x60 }, { 0x4F, 0x61 }, { 0x50, 0x62 }, { 0x51, 0x63 }, { 0x4B, 0x64 }, { 0x4C, 0x65 },
            { 0x4D, 0x66 }, { 0x47, 0x67 }, { 0x48, 0x68 }, { 0x49, 0x69 }, { 0x53, 0x6E }
        };

        public static int FromDirectInput(int code)
        {
            if (code <= 0 || code > byte.MaxValue) return 0;
            var scan = (code & ExtendedCode) == 0 ? code : ExtendedPrefix | (code & ~ExtendedCode);
            if (!NumericPad.TryGetValue(code, out var key)) key = (int)MapVirtualKey((uint)scan, ToVirtualKey);
            return ToDirectInput(key) == code ? key : 0;
        }

        public static int ToDirectInput(int virtualKey)
        {
            var scan = ToScanCode(virtualKey);
            return IsExtended(scan) ? scan & byte.MaxValue | ExtendedCode : scan;
        }

        public static int ToScanCode(int virtualKey)
        {
            var scan = (int)MapVirtualKey((uint)virtualKey, ToExtendedScanCode);
            return Navigation.Contains(virtualKey) ? scan | ExtendedPrefix : scan;
        }

        public static bool IsExtended(int scanCode)
        {
            return scanCode > byte.MaxValue;
        }

        public static string Name(int virtualKey)
        {
            if (virtualKey >= FirstFunctionKey && virtualKey <= LastFunctionKey)
            {
                return FunctionKey + (virtualKey - FirstFunctionKey + 1).ToString(CultureInfo.InvariantCulture);
            }
            var scan = ToScanCode(virtualKey);
            var place = (scan & byte.MaxValue) << ScanCodeShift | (IsExtended(scan) ? ExtendedBit : 0);
            var name = new StringBuilder(LongestName);
            return GetKeyNameText(place, name, name.Capacity) > 0
                ? name.ToString()
                : virtualKey.ToString(CultureInfo.InvariantCulture);
        }

        [DllImport("user32.dll", EntryPoint = "MapVirtualKeyW")]
        private static extern uint MapVirtualKey(uint code, uint mapType);

        [DllImport("user32.dll", EntryPoint = "GetKeyNameTextW", CharSet = CharSet.Unicode)]
        private static extern int GetKeyNameText(int place, StringBuilder name, int size);
    }
}
