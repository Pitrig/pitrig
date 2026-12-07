using System;
using System.Collections;
using System.Reflection;
using GameReaderCommon;

namespace Pitrig.SimHub
{
    internal sealed class AccBroadcastLap
    {
        private const BindingFlags Public = BindingFlags.Public | BindingFlags.Instance;

        private Type rawType;
        private FieldInfo cars;
        private FieldInfo graphics;
        private FieldInfo playerCar;
        private PropertyInfo currentLap;
        private PropertyInfo isInvalid;

        public bool? Invalid(StatusDataBase status)
        {
            var raw = status.GetRawDataObject();
            if (raw == null) return null;
            if (raw.GetType() != rawType) Bind(raw.GetType());
            if (cars == null || playerCar == null) return null;
            try
            {
                var car = (cars.GetValue(raw) as IDictionary)?[playerCar.GetValue(graphics.GetValue(raw))];
                var lap = car == null ? null : Read(ref currentLap, car, "CurrentLap");
                return lap == null ? null : Read(ref isInvalid, lap, "IsInvalid") as bool?;
            }
            catch (Exception exception) when (exception is InvalidOperationException ||
                                              exception is IndexOutOfRangeException ||
                                              exception is TargetInvocationException)
            {
                return null;
            }
        }

        private void Bind(Type type)
        {
            rawType = type;
            cars = type.GetField("Cars", Public);
            graphics = type.GetField("Graphics", Public);
            playerCar = graphics?.FieldType.GetField("PlayerCarID", Public);
        }

        private static object Read(ref PropertyInfo property, object owner, string name)
        {
            var type = owner.GetType();
            if (property?.ReflectedType != type) property = type.GetProperty(name, Public);
            return property?.GetValue(owner);
        }
    }
}
