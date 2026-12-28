using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading;

namespace Pitrig.SimHub
{
    internal sealed partial class ConfiguratorLink : ILineSink
    {
        private const int HeaderBytes = TelemetryCatalog.LinkHeaderBytes;
        private const int SubscriberTimeoutMs = TelemetryCatalog.LinkSilenceMs;
        private const int StatusIntervalMs = TelemetryCatalog.LinkRequestIntervalMs;
        private const int ConnectionResetControlCode = -1744830452;
        private const int ReceiveCapacity = 65536;
        private const string StatusMarker = ControlProtocol.PluginPrefix + "STATUS\n";
        private const string InputMarker = ControlProtocol.PluginPrefix + "INPUT\n";
        private const string TraceSource = "configurator";

        private readonly byte[] datagram = new byte[HeaderBytes + TelemetryCatalog.LinkMaximumPayload];
        private readonly FieldStream stream = new FieldStream();
        private readonly Stopwatch clock;
        private readonly object gate = new object();
        private readonly List<LinkRelease> releases = new List<LinkRelease>();
        private readonly string version = typeof(ConfiguratorLink).Assembly.GetName().Version.ToString(3);
        private Action nudge;
        private Socket socket;
        private IPEndPoint subscriber;
        private double subscribedAt;
        private bool subscriberIsNew;
        private HashSet<string> holds = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        private double holdsAt;
        private double inputsAt = double.NegativeInfinity;
        private InputMapping wiring;
        private PortValues published;
        private string publishedPort;
        private long sequence;
        private string status = string.Empty;
        private double nextStatus;
        private int length;
        private int datagramSequence;
        private long packetsSent;
        private long sendErrors;

        public ConfiguratorLink(Stopwatch clock)
        {
            this.clock = clock;
            Encoding.ASCII.GetBytes(TelemetryCatalog.LinkMagic, 0, 2, datagram, 0);
            datagram[2] = TelemetryCatalog.LinkVersion;
        }

        public long PacketsSent => Interlocked.Read(ref packetsSent);

        public long SendErrors => Interlocked.Read(ref sendErrors);

        public bool IsOpen => socket != null;

        public string Target
        {
            get
            {
                lock (gate) return Live() ? subscriber.ToString() : string.Empty;
            }
        }

        public int FieldCount => Ready ? stream.Indices.Length : 0;

        private bool Ready
        {
            get
            {
                lock (gate) return Live();
            }
        }

        public void Start(int port, Action onRequest)
        {
            Close();
            nudge = onRequest;
            var opened = new Socket(AddressFamily.InterNetwork, SocketType.Dgram, ProtocolType.Udp);
            try
            {
                opened.IOControl(ConnectionResetControlCode, new byte[] { 0 }, null);
            }
            catch (SocketException)
            {
            }
            try
            {
                opened.Bind(new IPEndPoint(IPAddress.Any, port));
            }
            catch
            {
                opened.Close();
                throw;
            }
            socket = opened;
            length = 0;
            new Thread(() => Listen(opened)) { IsBackground = true, Name = "Pitrig configurator link" }.Start();
        }

        public void Close()
        {
            socket?.Close();
            socket = null;
            lock (gate)
            {
                subscriber = null;
                subscriberIsNew = false;
                holds = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                inputsAt = double.NegativeInfinity;
                wiring = null;
                own = null;
                status = string.Empty;
            }
            length = 0;
        }

        public void CollectWanted(bool[] wanted)
        {
            if (!Ready) return;
            foreach (var index in stream.Indices) wanted[index] = true;
        }

        public void Report(string text, string details)
        {
            IPEndPoint destination;
            var now = clock.Elapsed.TotalMilliseconds;
            var whole = text + details;
            lock (gate)
            {
                if (!Live()) return;
                if (whole == status && now < nextStatus) return;
                status = whole;
                nextStatus = now + StatusIntervalMs;
                destination = subscriber;
            }
            var head = StatusMarker + "version=" + version + "\n";
            SendText(head + (Fits(head + whole) ? whole : text), destination);
        }

        public void ReportInput(string text)
        {
            IPEndPoint destination;
            lock (gate)
            {
                if (!Live() || clock.Elapsed.TotalMilliseconds - inputsAt > SubscriberTimeoutMs) return;
                destination = subscriber;
            }
            SendText(InputMarker + text, destination);
        }

        public void Publish(FieldValues values, InputState inputs)
        {
            if (socket == null) return;
            if (TakeNewSubscriber()) stream.Restart();
            if (!Ready) return;
            stream.Collect(ValuesFor(values, inputs), clock.Elapsed.TotalMilliseconds, this);
            Flush();
        }

        private PortValues ValuesFor(FieldValues values, InputState inputs)
        {
            var held = HeldPorts();
            var port = held.Count > 0 ? held[0] : null;
            if (published == null || !string.Equals(publishedPort, port, StringComparison.OrdinalIgnoreCase))
            {
                published = new PortValues(values, inputs, port, () => own);
                publishedPort = port;
            }
            return published;
        }

        public void Add(string wireId, string value)
        {
            var line = wireId + ";" + value + "\n";
            var required = Encoding.UTF8.GetByteCount(line);
            if (required > TelemetryCatalog.LinkMaximumPayload) return;
            if (length + required > TelemetryCatalog.LinkMaximumPayload) Flush();
            length += Encoding.UTF8.GetBytes(line, 0, line.Length, datagram, HeaderBytes + length);
        }

        private void Flush()
        {
            if (length == 0) return;
            IPEndPoint destination;
            lock (gate) destination = Live() ? subscriber : null;
            if (destination != null) Send(datagram, HeaderBytes + length, destination);
            length = 0;
        }

        private static bool Fits(string text)
        {
            return Encoding.UTF8.GetByteCount(text) <= TelemetryCatalog.LinkMaximumPayload;
        }

        private void SendText(string text, IPEndPoint destination)
        {
            if (!Fits(text)) return;
            var payload = Encoding.UTF8.GetBytes(text);
            var packet = new byte[HeaderBytes + payload.Length];
            Array.Copy(datagram, packet, TelemetryCatalog.LinkSequenceOffset);
            Buffer.BlockCopy(payload, 0, packet, HeaderBytes, payload.Length);
            Send(packet, packet.Length, destination);
        }

        private void Send(byte[] packet, int count, IPEndPoint destination)
        {
            var number = (uint)Interlocked.Increment(ref datagramSequence);
            for (var index = 0; index < 4; index++)
                packet[TelemetryCatalog.LinkSequenceOffset + index] = (byte)(number >> (8 * index));
            try
            {
                socket?.SendTo(packet, 0, count, SocketFlags.None, destination);
                Interlocked.Increment(ref packetsSent);
            }
            catch (Exception exception) when (exception is SocketException ||
                                              exception is ObjectDisposedException)
            {
                Interlocked.Increment(ref sendErrors);
            }
        }

        private bool Live()
        {
            return subscriber != null && clock.Elapsed.TotalMilliseconds - subscribedAt < SubscriberTimeoutMs;
        }
    }
}
