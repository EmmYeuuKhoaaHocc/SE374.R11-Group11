using System.Net;
using System.Net.Http.Headers;
using HospitalCore.Application.Common.Interfaces.Storage;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace HospitalCore.Infrastructure.Storage;

/// <summary>
/// SeaweedFS distributed blob and object storage adapter.
/// Communicates with SeaweedFS Filer REST API (port 8888) and S3 bucket hierarchy (/buckets/{bucket}/...).
/// Supports low-latency, zero-memory-buffer streaming for large NIfTI (.nii.gz) MRI volumes and segmentation masks.
/// </summary>
public class SeaweedFsStorageService : IStorageService
{
    private readonly HttpClient _httpClient;
    private readonly string _filerBaseUrl;
    private readonly string _defaultBucket;
    private readonly ILogger<SeaweedFsStorageService> _logger;

    public SeaweedFsStorageService(
        HttpClient httpClient,
        IConfiguration configuration,
        ILogger<SeaweedFsStorageService> logger)
    {
        _httpClient = httpClient;
        _logger = logger;
        _filerBaseUrl = (configuration["Storage:SeaweedFs:FilerUrl"] ?? "http://localhost:8888").TrimEnd('/');
        _defaultBucket = configuration["Storage:SeaweedFs:DefaultBucket"] ?? "neuroscan-scans";
    }

    public async Task<string> SaveFileAsync(string relativePath, Stream contentStream, CancellationToken ct = default)
    {
        var resolvedPath = ResolveFilerPath(relativePath);
        var requestUri = BuildRequestUri(resolvedPath);

        using var content = new StreamContent(contentStream);
        content.Headers.ContentType = new MediaTypeHeaderValue(GetContentType(resolvedPath));

        _logger.LogInformation("Uploading stream to SeaweedFS at '{RequestUri}' (content-type: {ContentType})",
            requestUri, content.Headers.ContentType);

        var response = await _httpClient.PutAsync(requestUri, content, ct);
        response.EnsureSuccessStatusCode();

        _logger.LogInformation("Successfully saved file to SeaweedFS: '{ResolvedPath}'", resolvedPath);
        return resolvedPath;
    }

    public async Task<Stream> OpenReadStreamAsync(string filePath, CancellationToken ct = default)
    {
        var requestUri = BuildRequestUri(filePath);
        _logger.LogInformation("Opening read stream from SeaweedFS at '{RequestUri}'", requestUri);

        var response = await _httpClient.GetAsync(requestUri, HttpCompletionOption.ResponseHeadersRead, ct);

        if (response.StatusCode == HttpStatusCode.NotFound)
        {
            throw new FileNotFoundException($"File not found in SeaweedFS storage at '{filePath}' ({requestUri})");
        }

        response.EnsureSuccessStatusCode();
        return await response.Content.ReadAsStreamAsync(ct);
    }

    public async Task DeleteFileAsync(string filePath, CancellationToken ct = default)
    {
        var requestUri = BuildRequestUri(filePath);
        _logger.LogInformation("Deleting object from SeaweedFS at '{RequestUri}'", requestUri);

        var response = await _httpClient.DeleteAsync(requestUri, ct);

        if (!response.IsSuccessStatusCode && response.StatusCode != HttpStatusCode.NotFound)
        {
            response.EnsureSuccessStatusCode();
        }
    }

    public async Task<bool> FileExistsAsync(string filePath, CancellationToken ct = default)
    {
        var requestUri = BuildRequestUri(filePath);
        using var request = new HttpRequestMessage(HttpMethod.Head, requestUri);

        try
        {
            var response = await _httpClient.SendAsync(request, ct);
            return response.IsSuccessStatusCode;
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to check existence for SeaweedFS path '{RequestUri}'", requestUri);
            return false;
        }
    }

    public bool FileExists(string filePath)
    {
        return FileExistsAsync(filePath).GetAwaiter().GetResult();
    }

    /// <summary>
    /// Resolves a logical relative path into a SeaweedFS Filer bucket hierarchy path.
    /// E.g. "cases/123/flair.nii.gz" -> "buckets/neuroscan-scans/cases/123/flair.nii.gz"
    /// </summary>
    private string ResolveFilerPath(string relativePath)
    {
        var normalized = relativePath.Replace('\\', '/').Trim('/');

        if (normalized.StartsWith("buckets/", StringComparison.OrdinalIgnoreCase))
        {
            return normalized;
        }

        if (normalized.StartsWith("neuroscan-scans/", StringComparison.OrdinalIgnoreCase) ||
            normalized.StartsWith("neuroscan-masks/", StringComparison.OrdinalIgnoreCase) ||
            normalized.StartsWith("neuroscan-training/", StringComparison.OrdinalIgnoreCase) ||
            normalized.StartsWith("neuroscan-models/", StringComparison.OrdinalIgnoreCase) ||
            normalized.StartsWith("train_data_v1/", StringComparison.OrdinalIgnoreCase) ||
            normalized.StartsWith("val_data/", StringComparison.OrdinalIgnoreCase))
        {
            return $"buckets/{normalized}";
        }

        return $"buckets/{_defaultBucket}/{normalized}";
    }

    /// <summary>
    /// Builds full HTTP request URI against SeaweedFS Filer REST endpoint.
    /// </summary>
    private string BuildRequestUri(string pathOrUri)
    {
        if (Uri.TryCreate(pathOrUri, UriKind.Absolute, out var uri) && (uri.Scheme == "http" || uri.Scheme == "https"))
        {
            return pathOrUri;
        }

        var filerPath = ResolveFilerPath(pathOrUri);
        return $"{_filerBaseUrl}/{filerPath.TrimStart('/')}";
    }

    private static string GetContentType(string path)
    {
        if (path.EndsWith(".nii.gz", StringComparison.OrdinalIgnoreCase))
        {
            return "application/gzip";
        }

        if (path.EndsWith(".json", StringComparison.OrdinalIgnoreCase))
        {
            return "application/json";
        }

        return "application/octet-stream";
    }
}

