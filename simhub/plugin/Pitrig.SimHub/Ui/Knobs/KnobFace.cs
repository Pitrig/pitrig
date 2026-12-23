using System.Collections.Generic;
using System.Linq;
using System.Windows.Media;

namespace Pitrig.SimHub
{
    internal sealed class KnobFace
    {
        public static readonly KnobFace Add = new KnobFace { Adding = true, Accent = PageParts.ToneBrush(Tone.Idle) };

        public List<string> Labels { get; private set; } = new List<string>();

        public int Reachable { get; private set; }

        public int Position { get; private set; }

        public int Lit { get; private set; }

        public int Found { get; private set; }

        public bool Learning { get; private set; }

        public bool Adding { get; private set; }

        public bool Sure { get; private set; }

        public bool Small { get; private set; }

        public string Centre { get; private set; } = string.Empty;

        public string Caption { get; private set; } = string.Empty;

        public Brush Accent { get; private set; }

        public int Places => Learning ? KnobLearning.MaximumPositions : Labels.Count;

        public static KnobFace Teach(int found)
        {
            return new KnobFace
            {
                Learning = true,
                Found = found,
                Position = found,
                Sure = true,
                Centre = found + "/" + KnobLearning.MaximumPositions,
                Caption = UiText.KnobsTurnIt,
                Accent = PageParts.ToneBrush(Tone.Good)
            };
        }

        public static KnobFace Switch(int position)
        {
            return new KnobFace
            {
                Labels = Enumerable.Range(1, InputState.PositionCount).Select(KnobLook.Whole).ToList(),
                Reachable = InputState.PositionCount,
                Position = position,
                Lit = position,
                Sure = position > 0,
                Centre = position > 0 ? KnobLook.Whole(position) : KnobLook.Nothing,
                Accent = Paint.Blue
            };
        }

        public static KnobFace Sample(int position)
        {
            var sample = Switch(position);
            sample.Labels = sample.Labels.Select(label => string.Empty).ToList();
            return sample;
        }

        public static KnobFace Of(KnobView view)
        {
            var look = KnobLook.Of(view.Setting);
            var set = view.Setting != null;
            var values = Enumerable.Range(1, view.Positions).Select(view.ValueAt).ToList();
            return new KnobFace
            {
                Labels = values.Select((value, index) => set
                    ? KnobLook.Text(view.Setting, value)
                    : KnobLook.Whole(index + 1)).ToList(),
                Reachable = values.TakeWhile((value, index) => index == 0 || value == null || value > values[index - 1]).Count(),
                Position = view.Position,
                Lit = view.LevelPosition(),
                Sure = view.Heard,
                Small = set && view.Setting.Measured,
                Centre = (view.Level ?? view.ValueAt(view.Position)) is double shown
                    ? KnobLook.Text(view.Setting, shown)
                    : KnobLook.Nothing,
                Caption = set ? look.Code : string.Empty,
                Accent = look.Accent
            };
        }

        public bool Same(KnobFace other)
        {
            return other != null && Learning == other.Learning && Adding == other.Adding && Found == other.Found && Position == other.Position &&
                   Lit == other.Lit && Sure == other.Sure && Centre == other.Centre && Caption == other.Caption &&
                   Reachable == other.Reachable && ReferenceEquals(Accent, other.Accent) && Labels.SequenceEqual(other.Labels);
        }
    }
}
