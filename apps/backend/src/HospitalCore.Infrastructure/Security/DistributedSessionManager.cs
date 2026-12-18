using System.Text.Json;
using HospitalCore.Application.Common.Interfaces.Security;
using Microsoft.Extensions.Caching.Distributed;
using Microsoft.Extensions.Logging;

namespace HospitalCore.Infrastructure.Security;

public class DistributedSessionManager : ISessionManager
{
    private const string KeyPrefix = "neuroscan:session:";
    private const string PkceKeyPrefix = "neuroscan:pkce:";
    private readonly IDistributedCache _cache;
    private readonly ILogger<DistributedSessionManager> _logger;

    public DistributedSessionManager(IDistributedCache cache, ILogger<DistributedSessionManager> logger)
    {
        _cache = cache;
        _logger = logger;
    }

    public async Task<UserSession?> GetSessionAsync(string sessionId, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(sessionId))
            return null;

        var key = $"{KeyPrefix}{sessionId}";
        var json = await _cache.GetStringAsync(key, ct);

        if (string.IsNullOrEmpty(json))
        {
            _logger.LogDebug("Session key '{Key}' not found or expired in cache", key);
            return null;
        }

        try
        {
            return JsonSerializer.Deserialize<UserSession>(json);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to deserialize session payload for key '{Key}'", key);
            return null;
        }
    }

    public async Task SaveSessionAsync(UserSession session, TimeSpan lifetime, CancellationToken ct = default)
    {
        var key = $"{KeyPrefix}{session.SessionId}";
        var json = JsonSerializer.Serialize(session);

        var options = new DistributedCacheEntryOptions
        {
            AbsoluteExpirationRelativeToNow = lifetime
        };

        await _cache.SetStringAsync(key, json, options, ct);
        _logger.LogDebug("Session saved to cache for user '{UserId}' with lifetime {LifetimeMinutes}min",
            session.UserId, lifetime.TotalMinutes);
    }

    public async Task RemoveSessionAsync(string sessionId, CancellationToken ct = default)
    {
        var key = $"{KeyPrefix}{sessionId}";
        await _cache.RemoveAsync(key, ct);
        _logger.LogDebug("Session '{Key}' removed from cache", key);
    }

    public async Task SavePkceVerifierAsync(string state, string codeVerifier, TimeSpan lifetime, CancellationToken ct = default)
    {
        var key = $"{PkceKeyPrefix}{state}";
        var options = new DistributedCacheEntryOptions
        {
            AbsoluteExpirationRelativeToNow = lifetime
        };
        await _cache.SetStringAsync(key, codeVerifier, options, ct);
    }

    public async Task<string?> ConsumePkceVerifierAsync(string state, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(state))
            return null;

        var key = $"{PkceKeyPrefix}{state}";
        var verifier = await _cache.GetStringAsync(key, ct);
        if (!string.IsNullOrEmpty(verifier))
        {
            await _cache.RemoveAsync(key, ct);
        }
        return verifier;
    }
}

