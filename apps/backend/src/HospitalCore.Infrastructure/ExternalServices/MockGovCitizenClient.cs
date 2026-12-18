using System.Net.Http.Json;
using System.Text.Json;
using HospitalCore.Application.Common.Interfaces.External;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace HospitalCore.Infrastructure.ExternalServices;

public class MockGovCitizenClient : IMockGovCitizenClient
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower
    };

    private readonly HttpClient _httpClient;
    private readonly string _baseUrl;
    private readonly ILogger<MockGovCitizenClient> _logger;

    public MockGovCitizenClient(HttpClient httpClient, IConfiguration configuration, ILogger<MockGovCitizenClient> logger)
    {
        _httpClient = httpClient;
        _logger = logger;
        _baseUrl = (configuration["MockGov:BaseUrl"] ?? configuration["Vneid:Issuer"] ?? "http://localhost:5001").TrimEnd('/');
    }

    public async Task<CitizenVerificationDto?> GetCitizenByCccdAsync(string cccd, CancellationToken ct = default)
    {
        try
        {
            var url = $"{_baseUrl}/api/v1/c06/citizen/{Uri.EscapeDataString(cccd)}";
            var response = await _httpClient.GetAsync(url, ct);

            if (response.StatusCode == System.Net.HttpStatusCode.NotFound)
            {
                return null;
            }

            response.EnsureSuccessStatusCode();
            return await response.Content.ReadFromJsonAsync<CitizenVerificationDto>(JsonOptions, cancellationToken: ct);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to verify citizen CCCD '{Cccd}' against C06 database", cccd);
            return null;
        }
    }

    public async Task<PractitionerVerificationDto?> GetPractitionerByCchnAsync(string cchn, CancellationToken ct = default)
    {
        try
        {
            var url = $"{_baseUrl}/api/v1/byt/practitioner/{Uri.EscapeDataString(cchn)}";
            var response = await _httpClient.GetAsync(url, ct);

            if (response.StatusCode == System.Net.HttpStatusCode.NotFound)
            {
                return null;
            }

            response.EnsureSuccessStatusCode();
            return await response.Content.ReadFromJsonAsync<PractitionerVerificationDto>(JsonOptions, cancellationToken: ct);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to verify practitioner CCHN '{Cchn}' against BYT database", cchn);
            return null;
        }
    }

    public async Task<IReadOnlyList<PractitionerVerificationDto>> GetPractitionersByFacilityAsync(string maCskcb, CancellationToken ct = default)
    {
        try
        {
            var url = $"{_baseUrl}/api/v1/byt/practitioners?ma_cskcb={Uri.EscapeDataString(maCskcb)}";
            var response = await _httpClient.GetAsync(url, ct);
            response.EnsureSuccessStatusCode();

            var wrapper = await response.Content.ReadFromJsonAsync<PractitionerListWrapper>(JsonOptions, cancellationToken: ct);
            return wrapper?.Practitioners ?? [];
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to fetch practitioners for facility '{MaCskcb}' from BYT database", maCskcb);
            return [];
        }
    }

    public async Task<FacilityVerificationDto?> GetFacilityByCodeAsync(string maBv, CancellationToken ct = default)
    {
        try
        {
            var url = $"{_baseUrl}/api/v1/byt/facilities/{Uri.EscapeDataString(maBv)}";
            var response = await _httpClient.GetAsync(url, ct);

            if (response.StatusCode == System.Net.HttpStatusCode.NotFound)
            {
                return null;
            }

            response.EnsureSuccessStatusCode();
            return await response.Content.ReadFromJsonAsync<FacilityVerificationDto>(JsonOptions, cancellationToken: ct);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to fetch medical facility '{MaBv}' against BYT database", maBv);
            return null;
        }
    }

    private sealed class PractitionerListWrapper
    {
        public List<PractitionerVerificationDto> Practitioners { get; set; } = [];
    }
}

