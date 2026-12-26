using System.Collections.Generic;

namespace Pitrig.SimHub
{
    internal sealed class BoardModel
    {
        private static readonly Dictionary<string, BoardModel> Models = new Dictionary<string, BoardModel>
        {
            { "t_display_s3", new BoardModel("T-Display S3", BoardShape.Wide) },
            { "guition_esp32_4848s040", new BoardModel("Guition 4848S040", BoardShape.Square) },
            { "guition_jc1060p470c", new BoardModel("Guition JC1060P470C", BoardShape.Wide) },
            { "esp32s3_devkit", new BoardModel("ESP32-S3 DevKitC-1", BoardShape.Bare) }
        };

        private BoardModel(string name, BoardShape shape)
        {
            Name = name;
            Shape = shape;
        }

        public string Name { get; }

        public BoardShape Shape { get; }

        public static BoardModel Of(string board)
        {
            return Models.TryGetValue(board, out var model) ? model : new BoardModel(board, BoardShape.Unknown);
        }
    }
}
