using FluentValidation;
using HospitalCore.Application.Common.Exceptions;
using HospitalCore.Application.Common.Interfaces.Repositories;
using HospitalCore.Application.Common.Mediator;

namespace HospitalCore.Application.Features.Cases.ProcessInferenceCallback;

public record ProcessInferenceCallbackCommand(
    Guid CaseId,
    string TaskId,
    string Status,
    string P05MaskPath,
    string P50MaskPath,
    string P95MaskPath,
    string MetricsJson,
    int ExecutionDurationMs) : IRequest<bool>;

public class ProcessInferenceCallbackCommandValidator : AbstractValidator<ProcessInferenceCallbackCommand>
{
    public ProcessInferenceCallbackCommandValidator()
    {
        RuleFor(x => x.CaseId).NotEmpty();
        RuleFor(x => x.TaskId).NotEmpty();
        RuleFor(x => x.Status).NotEmpty();
    }
}

public class ProcessInferenceCallbackCommandHandler : IRequestHandler<ProcessInferenceCallbackCommand, bool>
{
    private readonly ICaseRepository _caseRepository;
    private readonly IUnitOfWork _unitOfWork;

    public ProcessInferenceCallbackCommandHandler(
        ICaseRepository caseRepository,
        IUnitOfWork unitOfWork)
    {
        _caseRepository = caseRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<bool> Handle(ProcessInferenceCallbackCommand request, CancellationToken cancellationToken)
    {
        var tumorCase = await _caseRepository.GetByIdWithFullTreeAsync(request.CaseId, cancellationToken);
        if (tumorCase == null)
        {
            throw new NotFoundException($"BrainTumorCase with ID '{request.CaseId}' was not found.");
        }

        if (tumorCase.Scan?.Inference == null)
        {
            throw new NotFoundException($"No AI inference record associated with case '{request.CaseId}'.");
        }

        if (request.Status.Equals("COMPLETED", StringComparison.OrdinalIgnoreCase))
        {
            tumorCase.Scan.Inference.UpdateResults(
                request.P05MaskPath,
                request.P50MaskPath,
                request.P95MaskPath,
                request.MetricsJson,
                request.ExecutionDurationMs);
        }
        else
        {
            tumorCase.Scan.Inference.MarkFailed(request.MetricsJson);
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);
        return true;
    }
}

