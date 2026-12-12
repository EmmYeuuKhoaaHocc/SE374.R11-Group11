using System.Security.Claims;
using HospitalCore.Application.Common.Interfaces.Security;

namespace HospitalCore.Api.Middleware;

public class SessionAuthenticationMiddleware
{
    private const string CookieName = "__Host-HospitalSession";
    private const string FallbackCookieName = "HospitalSession";
    private readonly RequestDelegate _next;
    private readonly ILogger<SessionAuthenticationMiddleware> _logger;

    public SessionAuthenticationMiddleware(RequestDelegate _next, ILogger<SessionAuthenticationMiddleware> logger)
    {
        this._next = _next;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context, ISessionManager sessionManager)
    {
        // Extract session cookie (check both __Host- prefixed and standard fallback for HTTP dev)
        string? sessionId = null;
        if (context.Request.Cookies.TryGetValue(CookieName, out var cookieVal))
        {
            sessionId = cookieVal;
        }
        else if (context.Request.Cookies.TryGetValue(FallbackCookieName, out var fallbackVal))
        {
            sessionId = fallbackVal;
        }

        if (!string.IsNullOrWhiteSpace(sessionId))
        {
            var session = await sessionManager.GetSessionAsync(sessionId, context.RequestAborted);
            if (session != null)
            {
                var claims = new List<Claim>
                {
                    new(ClaimTypes.NameIdentifier, session.UserId.ToString()),
                    new(ClaimTypes.Name, session.FullName),
                    new(ClaimTypes.Role, session.Role),
                    new("cccd", session.Cccd),
                    new("hospital_id", session.HospitalId.ToString()),
                    new("ma_cskcb", session.MaCskcb),
                    new("session_id", session.SessionId)
                };

                if (!string.IsNullOrWhiteSpace(session.MaCchn))
                {
                    claims.Add(new Claim("ma_cchn", session.MaCchn));
                }
                if (!string.IsNullOrWhiteSpace(session.MaChucDanh))
                {
                    claims.Add(new Claim("ma_chuc_danh", session.MaChucDanh));
                }
                if (!string.IsNullOrWhiteSpace(session.TenChucDanh))
                {
                    claims.Add(new Claim("ten_chuc_danh", session.TenChucDanh));
                }
                if (!string.IsNullOrWhiteSpace(session.PhamViHoatDong))
                {
                    claims.Add(new Claim("pham_vi_hoat_dong", session.PhamViHoatDong));
                }

                var identity = new ClaimsIdentity(claims, "HospitalSessionCookie");
                context.User = new ClaimsPrincipal(identity);

                _logger.LogDebug("Authenticated user '{UserId}' from session cookie '{SessionId}'",
                    session.UserId, sessionId);
            }
        }

        await _next(context);
    }
}

