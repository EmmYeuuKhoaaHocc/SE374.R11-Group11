namespace HospitalCore.Application.Common.Interfaces.Notifications;

public record CaseEvent(string EventType, object Data);

public interface ICaseEventBroadcaster
{
    void Publish(Guid caseId, string eventType, object data);
    IAsyncEnumerable<CaseEvent> SubscribeAsync(Guid caseId, CancellationToken ct);
}

