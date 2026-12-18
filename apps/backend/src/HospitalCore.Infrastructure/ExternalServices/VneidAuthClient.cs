using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using HospitalCore.Application.Common.Interfaces.External;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace HospitalCore.Infrastructure.ExternalServices;

public class VneidAuthClient : IVneidAuthClient
{
    private readonly HttpClient _httpClient;
    private readonly IConfiguration _configuration;
    private readonly ILogger<VneidAuthClient> _logger;

    public VneidAuthClient(HttpClient httpClient, IConfiguration configuration, ILogger<VneidAuthClient> logger)
    {
        _httpClient = httpClient;
        _configuration = configuration;
        _logger = logger;
    }

    public string BuildAuthorizationUrl(string state, string codeChallenge, string redirectUri)
    {
        var issuer = (_configuration["Vneid:Issuer"] ?? "http://localhost:5001").TrimEnd('/');
        var clientId = _configuration["Vneid:ClientId"] ?? "neuroscan-client";
        var nonce = Guid.NewGuid().ToString("N");

        var queryParams = new Dictionary<string, string>
        {
            ["client_id"] = clientId,
            ["redirect_uri"] = redirectUri,
            ["response_type"] = "code",
            ["scope"] = "openid profile cccd bhyt",
            ["state"] = state,
            ["nonce"] = nonce,
            ["code_challenge"] = codeChallenge,
            ["code_challenge_method"] = "S256"
        };

        var queryString = string.Join("&", queryParams.Select(kv => $"{Uri.EscapeDataString(kv.Key)}={Uri.EscapeDataString(kv.Value)}"));
        return $"{issuer}/oauth/authorize?{queryString}";
    }

    public async Task<VneidTokenResponse> ExchangeCodeAsync(string code, string redirectUri, string codeVerifier, CancellationToken ct = default)
    {
        var issuer = _configuration["Vneid:Issuer"] ?? "http://localhost:5001";
        var clientId = _configuration["Vneid:ClientId"] ?? "neuroscan-client";
        var clientSecret = _configuration["Vneid:ClientSecret"] ?? "neuroscan-secret-key-123456";

        var tokenEndpoint = $"{issuer.TrimEnd('/')}/oauth/token";

        var formParams = new Dictionary<string, string>
        {
            ["grant_type"] = "authorization_code",
            ["code"] = code,
            ["client_id"] = clientId,
            ["client_secret"] = clientSecret,
            ["redirect_uri"] = redirectUri,
            ["code_verifier"] = codeVerifier
        };

        using var request = new HttpRequestMessage(HttpMethod.Post, tokenEndpoint)
        {
            Content = new FormUrlEncodedContent(formParams)
        };

        _logger.LogInformation("Calling VNeID token endpoint at {TokenEndpoint}", tokenEndpoint);
        using var response = await _httpClient.SendAsync(request, ct);

        if (!response.IsSuccessStatusCode)
        {
            var errorBody = await response.Content.ReadAsStringAsync(ct);
            _logger.LogError("VNeID token exchange failed with status {StatusCode}: {ErrorBody}", response.StatusCode, errorBody);
            throw new HttpRequestException($"Failed to exchange authorization code with VNeID: {response.StatusCode} - {errorBody}");
        }

        var result = await response.Content.ReadFromJsonAsync<VneidTokenResponse>(cancellationToken: ct);
        if (result == null || string.IsNullOrWhiteSpace(result.AccessToken))
        {
            throw new InvalidOperationException("VNeID token endpoint returned an empty or invalid payload.");
        }

        return result;
    }

    public VneidClaimsDto ParseTokenClaims(string token)
    {
        try
        {
            // JWT structure: header.payload.signature
            var parts = token.Split('.');
            if (parts.Length < 2)
            {
                throw new ArgumentException("Invalid JWT token format.");
            }

            var payloadBase64 = parts[1];
            // Fix base64url padding
            payloadBase64 = payloadBase64.Replace('-', '+').Replace('_', '/');
            switch (payloadBase64.Length % 4)
            {
                case 2: payloadBase64 += "=="; break;
                case 3: payloadBase64 += "="; break;
            }

            var payloadBytes = Convert.FromBase64String(payloadBase64);
            var jsonString = Encoding.UTF8.GetString(payloadBytes);

            using var doc = JsonDocument.Parse(jsonString);
            var root = doc.RootElement;

            var cccd = root.TryGetProperty("cccd", out var cccdProp) ? cccdProp.GetString() ?? "" : "";
            var name = root.TryGetProperty("name", out var nameProp) ? nameProp.GetString() ?? "" : "";
            var cchn = root.TryGetProperty("cchn", out var cchnProp) ? cchnProp.GetString() : null;
            var facilityId = root.TryGetProperty("facility_id", out var facProp) ? facProp.GetString() : null;
            var maChucDanh = root.TryGetProperty("ma_chuc_danh", out var mcdProp) ? mcdProp.GetString() : null;
            var tenChucDanh = root.TryGetProperty("ten_chuc_danh", out var tcdProp) ? tcdProp.GetString() : null;
            var scopeOfPractice = root.TryGetProperty("scope_of_practice", out var scopeProp) ? scopeProp.GetString() : null;
            var bhyt = root.TryGetProperty("bhyt_number", out var bhytProp) ? bhytProp.GetString() : null;
            var birthdate = root.TryGetProperty("birthdate", out var birthProp) ? birthProp.GetString() : null;
            var gender = root.TryGetProperty("gender", out var genProp) ? genProp.GetString() : null;

            var roles = new List<string>();
            if (root.TryGetProperty("roles", out var rolesProp) && rolesProp.ValueKind == JsonValueKind.Array)
            {
                foreach (var el in rolesProp.EnumerateArray())
                {
                    var r = el.GetString();
                    if (!string.IsNullOrEmpty(r)) roles.Add(r);
                }
            }

            return new VneidClaimsDto
            {
                Cccd = cccd,
                Name = name,
                Cchn = cchn,
                FacilityId = facilityId,
                MaChucDanh = maChucDanh,
                TenChucDanh = tenChucDanh,
                ScopeOfPractice = scopeOfPractice,
                Roles = roles,
                BhytNumber = bhyt,
                Birthdate = birthdate,
                Gender = gender
            };
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to parse JWT token claims");
            throw new InvalidOperationException("Failed to decode token payload.", ex);
        }
    }
}

