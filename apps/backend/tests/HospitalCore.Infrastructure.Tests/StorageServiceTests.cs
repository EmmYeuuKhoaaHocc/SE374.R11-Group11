using System.Net;
using System.Text;
using HospitalCore.Infrastructure.Storage;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace HospitalCore.Infrastructure.Tests;

public class StorageServiceTests
{
    [Fact]
    public async Task LocalDiskStorageService_Lifecycle_SavesReadsAndDeletesSuccessfully()
    {
        var tempFolder = Path.Combine(Path.GetTempPath(), $"neuroscan_test_{Guid.NewGuid():N}");
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Storage:LocalBasePath"] = tempFolder
            })
            .Build();

        var service = new LocalDiskStorageService(config, NullLogger<LocalDiskStorageService>.Instance);
        var testData = "NIfTI MRI Mock Content 0123456789"u8.ToArray();
        var relativePath = "cases/test-case-1/flair.nii.gz";

        try
        {
            // 1. Save
            using var saveStream = new MemoryStream(testData);
            var savedPath = await service.SaveFileAsync(relativePath, saveStream);
            Assert.True(File.Exists(savedPath));

            // 2. Exists
            Assert.True(service.FileExists(relativePath));
            Assert.True(await service.FileExistsAsync(relativePath));

            // 3. Read
            await using var readStream = await service.OpenReadStreamAsync(relativePath);
            using var ms = new MemoryStream();
            await readStream.CopyToAsync(ms);
            Assert.Equal(testData, ms.ToArray());

            // 4. Delete
            await service.DeleteFileAsync(relativePath);
            Assert.False(service.FileExists(relativePath));
            Assert.False(await service.FileExistsAsync(relativePath));
        }
        finally
        {
            if (Directory.Exists(tempFolder))
            {
                Directory.Delete(tempFolder, true);
            }
        }
    }

    [Fact]
    public async Task SeaweedFsStorageService_SaveFileAsync_DispatchesPutWithProperContentTypeAndPath()
    {
        HttpRequestMessage? capturedRequest = null;
        byte[]? capturedBody = null;

        var handler = new MockHttpMessageHandler(async request =>
        {
            capturedRequest = request;
            if (request.Content != null)
            {
                capturedBody = await request.Content.ReadAsByteArrayAsync();
            }
            return new HttpResponseMessage(HttpStatusCode.Created);
        });

        var client = new HttpClient(handler)
        {
            BaseAddress = new Uri("http://localhost:8888/")
        };

        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Storage:SeaweedFs:FilerUrl"] = "http://localhost:8888",
                ["Storage:SeaweedFs:DefaultBucket"] = "neuroscan-scans"
            })
            .Build();

        var service = new SeaweedFsStorageService(client, config, NullLogger<SeaweedFsStorageService>.Instance);

        var fileBytes = Encoding.UTF8.GetBytes("fake compressed gzip nifti binary data");
        using var stream = new MemoryStream(fileBytes);

        var savedPath = await service.SaveFileAsync("cases/uuid-001/flair.nii.gz", stream);

        Assert.Equal("buckets/neuroscan-scans/cases/uuid-001/flair.nii.gz", savedPath);
        Assert.NotNull(capturedRequest);
        Assert.Equal(HttpMethod.Put, capturedRequest.Method);
        Assert.Equal("http://localhost:8888/buckets/neuroscan-scans/cases/uuid-001/flair.nii.gz", capturedRequest.RequestUri?.ToString());
        Assert.Equal("application/gzip", capturedRequest.Content?.Headers.ContentType?.MediaType);
        Assert.Equal(fileBytes, capturedBody);
    }

    [Fact]
    public async Task SeaweedFsStorageService_OpenReadStreamAsync_StreamsFileContent()
    {
        var expectedBytes = "MRI Scan Data"u8.ToArray();

        var handler = new MockHttpMessageHandler(_ => Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new ByteArrayContent(expectedBytes)
        }));

        var client = new HttpClient(handler);
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Storage:SeaweedFs:FilerUrl"] = "http://localhost:8888",
                ["Storage:SeaweedFs:DefaultBucket"] = "neuroscan-scans"
            })
            .Build();

        var service = new SeaweedFsStorageService(client, config, NullLogger<SeaweedFsStorageService>.Instance);

        await using var stream = await service.OpenReadStreamAsync("buckets/neuroscan-scans/cases/1/t1.nii.gz");
        using var ms = new MemoryStream();
        await stream.CopyToAsync(ms);

        Assert.Equal(expectedBytes, ms.ToArray());
    }

    [Fact]
    public async Task SeaweedFsStorageService_OpenReadStreamAsync_ThrowsFileNotFoundExceptionOn404()
    {
        var handler = new MockHttpMessageHandler(_ => Task.FromResult(new HttpResponseMessage(HttpStatusCode.NotFound)));

        var client = new HttpClient(handler);
        var config = new ConfigurationBuilder().Build();
        var service = new SeaweedFsStorageService(client, config, NullLogger<SeaweedFsStorageService>.Instance);

        await Assert.ThrowsAsync<FileNotFoundException>(() =>
            service.OpenReadStreamAsync("buckets/neuroscan-scans/non-existent.nii.gz"));
    }

    [Fact]
    public async Task SeaweedFsStorageService_FileExistsAsync_IssuesHeadRequest()
    {
        HttpMethod? capturedMethod = null;

        var handler = new MockHttpMessageHandler(req =>
        {
            capturedMethod = req.Method;
            return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK));
        });

        var client = new HttpClient(handler);
        var config = new ConfigurationBuilder().Build();
        var service = new SeaweedFsStorageService(client, config, NullLogger<SeaweedFsStorageService>.Instance);

        var exists = await service.FileExistsAsync("neuroscan-scans/test.nii.gz");

        Assert.True(exists);
        Assert.Equal(HttpMethod.Head, capturedMethod);
    }

    [Fact]
    public async Task SeaweedFsStorageService_DeleteFileAsync_IssuesDeleteRequest()
    {
        HttpMethod? capturedMethod = null;

        var handler = new MockHttpMessageHandler(req =>
        {
            capturedMethod = req.Method;
            return Task.FromResult(new HttpResponseMessage(HttpStatusCode.NoContent));
        });

        var client = new HttpClient(handler);
        var config = new ConfigurationBuilder().Build();
        var service = new SeaweedFsStorageService(client, config, NullLogger<SeaweedFsStorageService>.Instance);

        await service.DeleteFileAsync("buckets/neuroscan-scans/obsolete.nii.gz");

        Assert.Equal(HttpMethod.Delete, capturedMethod);
    }

    private class MockHttpMessageHandler(Func<HttpRequestMessage, Task<HttpResponseMessage>> handlerFunc) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            return handlerFunc(request);
        }
    }
}

