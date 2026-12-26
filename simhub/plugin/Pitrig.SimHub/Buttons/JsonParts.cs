using System;
using System.Collections.Generic;
using System.Globalization;
using System.Web.Script.Serialization;

namespace Pitrig.SimHub
{
    internal static class JsonParts
    {
        public static Dictionary<string, object> Root(string document)
        {
            if (string.IsNullOrEmpty(document)) return null;
            try
            {
                return new JavaScriptSerializer { MaxJsonLength = int.MaxValue }.DeserializeObject(document)
                    as Dictionary<string, object>;
            }
            catch (Exception exception) when (exception is ArgumentException || exception is InvalidOperationException)
            {
                return null;
            }
        }

        public static Dictionary<string, object> Child(Dictionary<string, object> parent, string key)
        {
            return parent != null && parent.TryGetValue(key, out var value) ? value as Dictionary<string, object> : null;
        }

        public static object[] Items(Dictionary<string, object> parent, string key)
        {
            return parent != null && parent.TryGetValue(key, out var value) && value is object[] items ? items : new object[0];
        }

        public static string Text(Dictionary<string, object> parent, string key)
        {
            return parent != null && parent.TryGetValue(key, out var value) && value is string text ? text : string.Empty;
        }

        public static int Number(Dictionary<string, object> parent, string key, int fallback)
        {
            if (parent == null || !parent.TryGetValue(key, out var value)) return fallback;
            switch (value)
            {
                case int whole: return whole;
                case long wide: return wide > int.MaxValue || wide < int.MinValue ? fallback : (int)wide;
                case decimal exact: return exact > int.MaxValue || exact < int.MinValue ? fallback : (int)exact;
                case double real: return double.IsNaN(real) || Math.Abs(real) > int.MaxValue ? fallback : (int)real;
                default: return int.TryParse(Convert.ToString(value, CultureInfo.InvariantCulture), NumberStyles.Integer,
                    CultureInfo.InvariantCulture, out var parsed) ? parsed : fallback;
            }
        }
    }
}
