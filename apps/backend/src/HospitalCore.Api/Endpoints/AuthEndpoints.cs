using HospitalCore.Application.Common.Mediator;
using HospitalCore.Application.Features.Auth.Callback;
using HospitalCore.Application.Features.Auth.GetCurrentUser;
using HospitalCore.Application.Features.Auth.Login;
using HospitalCore.Application.Features.Auth.Logout;
using Microsoft.AspNetCore.Mvc;

namespace HospitalCore.Api.Endpoints;

public record ExchangeSessionRequest(string Code, string? State);

public class AuthEndpoints : IEndpoint
{
    private const string CookieName = "__Host-HospitalSession";
    private const string FallbackCookieName = "HospitalSession";

    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/auth").WithTags("Authentication");
        var apiGroup = app.MapGroup("/api/v1/auth").WithTags("Authentication");

        // 1. Initiate Login with Mock VNeID OIDC
        RouteHandlerBuilder MapLogin(RouteGroupBuilder g) =>
            g.MapGet("/login", async (
                [FromQuery] string? returnUrl,
                IMediator mediator,
                IConfiguration configuration,
                HttpContext context) =>
            {
                var frontendUrl = (configuration["Frontend:Url"] ?? "http://localhost:3000").TrimEnd('/');
                var redirectUri = $"{frontendUrl}/auth/callback";
                var result = await mediator.Send(new LoginQuery(returnUrl, redirectUri));

                // 302 Redirect to Mock VNeID authorization endpoint
                return Results.Redirect(result.RedirectUrl);
            });

        MapLogin(group);
        MapLogin(apiGroup);

        // 2. Exchange Session Endpoint (called by Frontend /auth/callback)
        RouteHandlerBuilder MapExchangeSession(RouteGroupBuilder g) =>
            g.MapPost("/exchange-session", async (
                [FromBody] ExchangeSessionRequest request,
                IMediator mediator,
                IConfiguration configuration,
                HttpContext context) =>
            {
                if (string.IsNullOrWhiteSpace(request.Code))
                {
                    return Results.BadRequest(new { error = "invalid_request", message = "Mã xác thực authorization code không hợp lệ." });
                }

                var frontendUrl = (configuration["Frontend:Url"] ?? "http://localhost:3000").TrimEnd('/');
                var redirectUri = $"{frontendUrl}/auth/callback";

                var sessionResult = await mediator.Send(new CallbackCommand(request.Code, request.State, redirectUri));

                // Set secure session cookie (Section 3.2: Browser Cookie Security Configuration)
                var isHttps = context.Request.IsHttps;
                var cookieNameToUse = isHttps ? CookieName : FallbackCookieName;

                var cookieOptions = new CookieOptions
                {
                    HttpOnly = true,
                    Secure = isHttps,
                    SameSite = isHttps ? SameSiteMode.Strict : SameSiteMode.Lax,
                    Path = "/",
                    MaxAge = TimeSpan.FromHours(8)
                };

                context.Response.Cookies.Append(cookieNameToUse, sessionResult.SessionId, cookieOptions);

                return Results.Ok(sessionResult);
            });

        MapExchangeSession(group);
        MapExchangeSession(apiGroup);

        // 3. Invalidate Session / Logout
        RouteHandlerBuilder MapLogout(RouteGroupBuilder g) =>
            g.MapPost("/logout", async (IMediator mediator, HttpContext context) =>
            {
                string? sessionId = null;
                if (context.Request.Cookies.TryGetValue(CookieName, out var val)) sessionId = val;
                else if (context.Request.Cookies.TryGetValue(FallbackCookieName, out var val2)) sessionId = val2;

                if (!string.IsNullOrWhiteSpace(sessionId))
                {
                    await mediator.Send(new LogoutCommand(sessionId));
                }

                context.Response.Cookies.Delete(CookieName);
                context.Response.Cookies.Delete(FallbackCookieName);

                return Results.Ok(new { message = "Logged out successfully" });
            });

        MapLogout(group);
        MapLogout(apiGroup);

        // 4. Return Current Doctor / User Profile from Session
        app.MapGet("/api/me", async (IMediator mediator, HttpContext context) =>
        {
            if (context.User?.Identity?.IsAuthenticated != true)
            {
                return Results.Unauthorized();
            }

            var user = await mediator.Send(new GetCurrentUserQuery());
            return Results.Ok(user);
        }).WithTags("User Profile");
    }
}
