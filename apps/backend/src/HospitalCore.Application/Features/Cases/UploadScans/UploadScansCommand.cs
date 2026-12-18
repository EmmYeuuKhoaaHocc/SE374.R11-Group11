using System.Security.Cryptography;
using FluentValidation;
using HospitalCore.Application.Common.Exceptions;
using HospitalCore.Application.Common.Interfaces.Inference;
using HospitalCore.Application.Common.Interfaces.Repositories;
using HospitalCore.Application.Common.Interfaces.Storage;
using HospitalCore.Application.Common.Mediator;
using HospitalCore.Domain.Entities;

namespace HospitalCore.Application.Features.Cases.UploadScans;

public record UploadScansCommand(
    Guid CaseId,
    Stream FlairStream,
    string FlairFileName,
    Stream T1Stream,
    string T1FileName,
    Stream T1ceStream,
    string T1ceFileName,
    Stream T2Stream,
    string T2FileName) : IRequest<ScanUploadResultDto>;

public record ScanUploadResultDto(
    Guid ScanId,
    string Status,
    string ChecksumSha256,
    string FlairPath,
    string T1Path,
    string T1cePath,
    string T2Path);

public class UploadScansCommandValidator : AbstractValidator<UploadScansCommand>
{
    public UploadScansCommandValidator()
    {
        RuleFor(x => x.CaseId).NotEmpty();
        RuleFor(x => x.FlairStream).NotNull();
        RuleFor(x => x.T1Stream).NotNull();
        RuleFor(x => x.T1ceStream).NotNull();
        RuleFor(x => x.T2Stream).NotNull();
    }
}

public class UploadScansCommandHandler : IRequestHandler<UploadScansCommand, ScanUploadResultDto>
{
    private readonly ICaseRepository _caseRepository;
    private readonly IStorageService _storageService;
    private readonly IInferencePipelineService _inferencePipelineService;
    private readonly IUnitOfWork _unitOfWork;

    public UploadScansCommandHandler(
        ICaseRepository caseRepository,
        IStorageService storageService,
        IInferencePipelineService inferencePipelineService,
        IUnitOfWork unitOfWork)
    {
        _caseRepository = caseRepository;
        _storageService = storageService;
        _inferencePipelineService = inferencePipelineService;
        _unitOfWork = unitOfWork;
    }

    public async Task<ScanUploadResultDto> Handle(UploadScansCommand request, CancellationToken cancellationToken)
    {
        var tumorCase = await _caseRepository.GetByIdWithFullTreeAsync(request.CaseId, cancellationToken);
        if (tumorCase == null)
        {
            throw new NotFoundException($"BrainTumorCase with ID '{request.CaseId}' was not found.");
        }

        // 1. Stream 4 sequences into SeaweedFS and compute combined SHA-256
        using var sha256 = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);

        var flairPath = await SaveAndHashStreamAsync(
            $"cases/{tumorCase.Id}/flair.nii.gz",
            request.FlairStream,
            sha256,
            cancellationToken);

        var t1Path = await SaveAndHashStreamAsync(
            $"cases/{tumorCase.Id}/t1.nii.gz",
            request.T1Stream,
            sha256,
            cancellationToken);

        var t1cePath = await SaveAndHashStreamAsync(
            $"cases/{tumorCase.Id}/t1ce.nii.gz",
            request.T1ceStream,
            sha256,
            cancellationToken);

        var t2Path = await SaveAndHashStreamAsync(
            $"cases/{tumorCase.Id}/t2.nii.gz",
            request.T2Stream,
            sha256,
            cancellationToken);

        var combinedChecksumHex = Convert.ToHexString(sha256.GetHashAndReset()).ToLowerInvariant();

        // 2. Attach or Update MriScan Aggregate on Case
        Guid scanId;
        if (tumorCase.Scan == null)
        {
            var scan = new MriScan(
                tumorCase.Id,
                flairPath,
                t1Path,
                t1cePath,
                t2Path,
                combinedChecksumHex);

            await _caseRepository.AddScanAsync(scan, cancellationToken);
            tumorCase.AttachMriScan(scan);
            scanId = scan.Id;
        }
        else
        {
            tumorCase.Scan.UpdateScanFiles(
                flairPath,
                t1Path,
                t1cePath,
                t2Path,
                combinedChecksumHex);
            scanId = tumorCase.Scan.Id;
        }

        tumorCase.MarkInferencePending();

        // 3. Commit Unit of Work
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        // 4. Enqueue Asynchronous Background AI Inference Pipeline
        _inferencePipelineService.EnqueueInference(tumorCase.Id);

        return new ScanUploadResultDto(
            scanId,
            "INFERENCE_PENDING",
            combinedChecksumHex,
            flairPath,
            t1Path,
            t1cePath,
            t2Path);
    }

    private async Task<string> SaveAndHashStreamAsync(
        string relativePath,
        Stream stream,
        IncrementalHash hash,
        CancellationToken ct)
    {
        using var ms = new MemoryStream();
        await stream.CopyToAsync(ms, ct);
        ms.Position = 0;

        var buffer = ms.ToArray();
        hash.AppendData(buffer);

        ms.Position = 0;
        return await _storageService.SaveFileAsync(relativePath, ms, ct);
    }
}
