using HospitalCore.Application.Common.Interfaces.Security;
using HospitalCore.Application.Common.Mediator;

namespace HospitalCore.Application.Features.Auth.Logout;

public record LogoutCommand(string SessionId) : IRequest<bool>;

public class LogoutCommandHandler : IRequestHandler<LogoutCommand, bool>
{
    private readonly ISessionManager _sessionManager;

    public LogoutCommandHandler(ISessionManager sessionManager)
    {
        _sessionManager = sessionManager;
    }

    public async Task<bool> Handle(LogoutCommand request, CancellationToken cancellationToken)
    {
        if (!string.IsNullOrWhiteSpace(request.SessionId))
        {
            await _sessionManager.RemoveSessionAsync(request.SessionId, cancellationToken);
        }

        return true;
    }
}

