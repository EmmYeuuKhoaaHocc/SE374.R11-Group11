using System.Collections.Concurrent;
using System.Threading.Channels;
using HospitalCore.Application.Common.Interfaces.Notifications;

namespace HospitalCore.Infrastructure.Notifications;

public class CaseEventBroadcaster : ICaseEventBroadcaster
{
    private readonly ConcurrentDictionary<Guid, ConcurrentBag<Channel<CaseEvent>>> _subscribers = new();

    public void Publish(Guid caseId, string eventType, object data)
    {
        if (!_subscribers.TryGetValue(caseId, out var bag))
        {
            return;
        }

        var evt = new CaseEvent(eventType, data);
        foreach (var channel in bag)
        {
            channel.Writer.TryWrite(evt);
        }
    }

    public async IAsyncEnumerable<CaseEvent> SubscribeAsync(Guid caseId, [System.Runtime.CompilerServices.EnumeratorCancellation] CancellationToken ct)
    {
        var channel = Channel.CreateUnbounded<CaseEvent>(new UnboundedChannelOptions
        {
            SingleWriter = false,
            SingleReader = true
        });

        var bag = _subscribers.GetOrAdd(caseId, _ => new ConcurrentBag<Channel<CaseEvent>>());
        bag.Add(channel);

        try
        {
            while (!ct.IsCancellationRequested && await channel.Reader.WaitToReadAsync(ct))
            {
                while (channel.Reader.TryRead(out var evt))
                {
                    yield return evt;
                }
            }
        }
        finally
        {
            channel.Writer.TryComplete();
            // Optional: prune completed channels if needed
        }
    }
}

