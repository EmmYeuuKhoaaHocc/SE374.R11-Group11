using HospitalCore.Application.Common.Exceptions;
using HospitalCore.Application.Common.Interfaces.Inference;
using HospitalCore.Application.Common.Interfaces.Repositories;
using HospitalCore.Application.Common.Interfaces.Security;
using HospitalCore.Application.Common.Mediator;
using HospitalCore.Domain.Enums;

namespace HospitalCore.Application.Features.Models;

public record ModelVersionDto(
    Guid Id,
    string Version,
    string? BaseVersion,
    string WeightsS3Key,
    string CalibrationS3Key,
    string? ManifestS3Key,
    string Status,
    bool IsActive,
    double? DiceWt,
    double? DiceTc,
    double? DiceEt,
    double? DiceMean,
    double? CoverageWt,
    double? CoverageTc,
    double? CoverageEt,
    double? WiseFtLambda,
    int NewCasesCount,
    int ReplayCasesCount,
    string? Notes,
    string? ErrorMessage,
    DateTimeOffset CreatedAt,
    DateTimeOffset? ActivatedAt);

public record ModelPipelineOverviewDto(
    string? ActiveVersion,
    int ReadyForTrainingCount,
    int MinimumBatchThreshold,
    bool TrainingInProgress,
    IReadOnlyList<ModelVersionDto> Versions);

public record GetModelVersionsQuery : IRequest<ModelPipelineOverviewDto>;

public class GetModelVersionsQueryHandler : IRequestHandler<GetModelVersionsQuery, ModelPipelineOverviewDto>
{
    private readonly IModelVersionRepository _modelRepo;
    private readonly ISubmittedCaseRepository _submittedRepo;

    public GetModelVersionsQueryHandler(
        IModelVersionRepository modelRepo,
        ISubmittedCaseRepository submittedRepo)
    {
        _modelRepo = modelRepo;
        _submittedRepo = submittedRepo;
    }

    public async Task<ModelPipelineOverviewDto> Handle(GetModelVersionsQuery request, CancellationToken cancellationToken)
    {
        var versions = await _modelRepo.GetAllOrderedAsync(cancellationToken);
        var active = versions.FirstOrDefault(v => v.IsActive);
        var readyCount = await _submittedRepo.CountReadyForTrainingAsync(cancellationToken);
        var trainingInProgress = versions.Any(v => v.Status == ModelVersionStatus.TRAINING);

        var items = versions.Select(v => new ModelVersionDto(
            v.Id,
            v.Version,
            v.BaseVersion,
            v.WeightsS3Key,
            v.CalibrationS3Key,
            v.ManifestS3Key,
            v.Status.ToString(),
            v.IsActive,
            v.DiceWt,
            v.DiceTc,
            v.DiceEt,
            v.DiceMean,
            v.CoverageWt,
            v.CoverageTc,
            v.CoverageEt,
            v.WiseFtLambda,
            v.NewCasesCount,
            v.ReplayCasesCount,
            v.Notes,
            v.ErrorMessage,
            v.CreatedAt,
            v.ActivatedAt)).ToList();

        return new ModelPipelineOverviewDto(
            active?.Version,
            readyCount,
            50,
            trainingInProgress,
            items);
    }
}

public record TriggerTrainingResult(Guid ModelVersionId, string Status, string Message);

public record TriggerTrainingCommand(bool Force = false) : IRequest<TriggerTrainingResult>;

public class TriggerTrainingCommandHandler : IRequestHandler<TriggerTrainingCommand, TriggerTrainingResult>
{
    private readonly IInferencePipelineService _pipelineService;
    private readonly ICurrentUserContext _currentUser;

    public TriggerTrainingCommandHandler(
        IInferencePipelineService pipelineService,
        ICurrentUserContext currentUser)
    {
        _pipelineService = pipelineService;
        _currentUser = currentUser;
    }

    public async Task<TriggerTrainingResult> Handle(TriggerTrainingCommand request, CancellationToken cancellationToken)
    {
        if (!_currentUser.IsAuthenticated)
        {
            throw new UnauthorizedAccessException("Authentication required.");
        }

        if (!string.Equals(_currentUser.Role, UserRole.HOSPITAL_ADMIN.ToString(), StringComparison.OrdinalIgnoreCase) &&
            !string.Equals(_currentUser.Role, UserRole.MOH_ADMIN.ToString(), StringComparison.OrdinalIgnoreCase))
        {
            throw new PermissionDeniedException("Chỉ Quản trị viên Bệnh viện hoặc Bộ Y tế mới có quyền kích hoạt huấn luyện liên tục.");
        }

        var modelVersionId = await _pipelineService.TriggerTrainingAsync(
            request.Force,
            $"Manual trigger by {_currentUser.FullName ?? _currentUser.Cccd ?? "Admin"}",
            cancellationToken);

        return new TriggerTrainingResult(
            modelVersionId,
            "TRAINING",
            "Đã gửi tác vụ huấn luyện continual learning (WiSE-FT + Golden Val Calibration) tới AI Trainer qua RabbitMQ.");
    }
}
