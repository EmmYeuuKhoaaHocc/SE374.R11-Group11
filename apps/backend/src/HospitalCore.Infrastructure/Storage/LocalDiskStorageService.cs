using HospitalCore.Application.Common.Interfaces.Storage;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace HospitalCore.Infrastructure.Storage;

public class LocalDiskStorageService : IStorageService
{
    private readonly string _baseStoragePath;
    private readonly ILogger<LocalDiskStorageService> _logger;

    public LocalDiskStorageService(IConfiguration configuration, ILogger<LocalDiskStorageService> logger)
    {
        _logger = logger;
        _baseStoragePath = configuration["Storage:LocalBasePath"] ?? Path.Combine(Directory.GetCurrentDirectory(), "storage");

        if (!Directory.Exists(_baseStoragePath))
        {
            Directory.CreateDirectory(_baseStoragePath);
        }
    }

    public async Task<string> SaveFileAsync(string relativePath, Stream contentStream, CancellationToken ct = default)
    {
        var fullPath = Path.Combine(_baseStoragePath, relativePath.TrimStart('/', '\\'));
        var directory = Path.GetDirectoryName(fullPath);

        if (!string.IsNullOrEmpty(directory) && !Directory.Exists(directory))
        {
            Directory.CreateDirectory(directory);
        }

        await using var fileStream = new FileStream(fullPath, FileMode.Create, FileAccess.Write, FileShare.None, 81920, useAsync: true);
        await contentStream.CopyToAsync(fileStream, ct);

        _logger.LogInformation("Saved file successfully to '{FullPath}'", fullPath);
        return fullPath;
    }

    public Task<Stream> OpenReadStreamAsync(string filePath, CancellationToken ct = default)
    {
        var path = File.Exists(filePath) ? filePath : Path.Combine(_baseStoragePath, filePath.TrimStart('/', '\\'));

        if (!File.Exists(path))
        {
            throw new FileNotFoundException($"File not found at '{path}'");
        }

        Stream stream = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read, 81920, useAsync: true);
        return Task.FromResult(stream);
    }

    public Task DeleteFileAsync(string filePath, CancellationToken ct = default)
    {
        var path = File.Exists(filePath) ? filePath : Path.Combine(_baseStoragePath, filePath.TrimStart('/', '\\'));

        if (File.Exists(path))
        {
            File.Delete(path);
            _logger.LogInformation("Deleted file at '{Path}'", path);
        }

        return Task.CompletedTask;
    }

    public Task<bool> FileExistsAsync(string filePath, CancellationToken ct = default)
    {
        return Task.FromResult(FileExists(filePath));
    }

    public bool FileExists(string filePath)
    {
        var path = File.Exists(filePath) ? filePath : Path.Combine(_baseStoragePath, filePath.TrimStart('/', '\\'));
        return File.Exists(path);
    }
}

