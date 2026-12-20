using System.Linq;
using System.Text.Json;

namespace System.Web.Script.Serialization
{
    public class JavaScriptSerializer
    {
        public int MaxJsonLength { get; set; } = 2097152;

        public T Deserialize<T>(string input) => Parsed(() => JsonSerializer.Deserialize<T>(input));

        public string Serialize(object value) => JsonSerializer.Serialize(value);

        public object DeserializeObject(string input) => Parsed(() =>
        {
            using (var document = JsonDocument.Parse(input)) return Plain(document.RootElement);
        });

        private static T Parsed<T>(Func<T> parse)
        {
            try
            {
                return parse();
            }
            catch (JsonException exception)
            {
                throw new ArgumentException(exception.Message, exception);
            }
        }

        private static object Plain(JsonElement element)
        {
            switch (element.ValueKind)
            {
                case JsonValueKind.Object:
                    return element.EnumerateObject().ToDictionary(property => property.Name, property => Plain(property.Value));
                case JsonValueKind.Array:
                    return element.EnumerateArray().Select(Plain).ToArray();
                case JsonValueKind.String:
                    return element.GetString();
                case JsonValueKind.Number:
                    return element.TryGetInt32(out var whole) ? (object)whole : element.GetDecimal();
                case JsonValueKind.True:
                    return true;
                case JsonValueKind.False:
                    return false;
                default:
                    return null;
            }
        }
    }
}
