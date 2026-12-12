using System.Security.Cryptography;
using System.Text;
using HospitalCore.Application.Common.Interfaces.External;
using HospitalCore.Application.Common.Interfaces.Security;
using HospitalCore.Application.Common.Mediator;

namespace HospitalCore.Application.Features.Auth.Login;

public record LoginQuery(string? ReturnUrl = null, string? RedirectUri = null) : IRequest<LoginResponseDto>;

public record LoginResponseDto(string RedirectUrl, string State);

public class LoginQueryHandler : IRequestHandler<LoginQuery, LoginResponseDto>
{
    private readonly ISessionManager _sessionManager;
    private readonly IVneidAuthClient _vneidAuthClient;

    public LoginQueryHandler(ISessionManager sessionManager, IVneidAuthClient vneidAuthClient)
    {
        _sessionManager = sessionManager;
        _vneidAuthClient = vneidAuthClient;
    }

    public async Task<LoginResponseDto> Handle(LoginQuery request, CancellationToken cancellationToken)
    {
        var state = Guid.NewGuid().ToString("N");

        // PKCE Code Verifier (random base64url string, >= 43 chars)
        var verifierBytes = RandomNumberGenerator.GetBytes(32);
        var codeVerifier = Base64UrlEncode(verifierBytes);

        // Code Challenge = Base64Url(SHA256(verifier))
        var challengeBytes = SHA256.HashData(Encoding.ASCII.GetBytes(codeVerifier));
        var codeChallenge = Base64UrlEncode(challengeBytes);

        await _sessionManager.SavePkceVerifierAsync(state, codeVerifier, TimeSpan.FromMinutes(10), cancellationToken);

        var redirectUri = string.IsNullOrWhiteSpace(request.RedirectUri)
            ? "http://localhost:3000/auth/callback"
            : request.RedirectUri;

        var redirectUrl = _vneidAuthClient.BuildAuthorizationUrl(state, codeChallenge, redirectUri);
        return new LoginResponseDto(redirectUrl, state);
    }

    private static string Base64UrlEncode(byte[] input)
    {
        return Convert.ToBase64String(input)
            .Replace("+", "-")
            .Replace("/", "_")
            .Replace("=", "");
    }
}
