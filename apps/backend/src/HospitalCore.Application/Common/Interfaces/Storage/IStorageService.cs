namespace HospitalCore.Application.Common.Interfaces.Storage;

public interface IStorageService
{
    Task<string> SaveFileAsync(string relativePath, Stream contentStream, CancellationToken ct = default);
    Task<Stream> OpenReadStreamAsync(string filePath, CancellationToken ct = default);
    Task DeleteFileAsync(string filePath, CancellationToken ct = default);
    Task<bool> FileExistsAsync(string filePath, CancellationToken ct = default);
    bool FileExists(string filePath);
}
