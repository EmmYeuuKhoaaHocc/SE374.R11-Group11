using FluentValidation;
using HospitalCore.Application.Common.Exceptions;
using HospitalCore.Application.Common.Interfaces.Repositories;
using HospitalCore.Application.Common.Interfaces.Security;
using HospitalCore.Application.Common.Mediator;
using HospitalCore.Domain.Exceptions;

namespace HospitalCore.Application.Features.Cases.FinalizeCase;

public record FinalizeCaseCommand(
    Guid CaseId,
    string DiagnosticConclusion) : IRequest<bool>;

public class FinalizeCaseCommandValidator : AbstractValidator<FinalizeCaseCommand>
{
    public FinalizeCaseCommandValidator()
    {
        RuleFor(x => x.CaseId).NotEmpty();
        RuleFor(x => x.DiagnosticConclusion)
            .NotEmpty()
            .MinimumLength(5)
            .WithMessage("Diagnostic conclusion must provide substantive clinical findings.");
    }
}

public class FinalizeCaseCommandHandler : IRequestHandler<FinalizeCaseCommand, bool>
{
    private readonly ICaseRepository _caseRepository;
    private readonly ICurrentUserContext _currentUserContext;
    private readonly IUnitOfWork _unitOfWork;

    public FinalizeCaseCommandHandler(
        ICaseRepository caseRepository,
        ICurrentUserContext currentUserContext,
        IUnitOfWork unitOfWork)
    {
        _caseRepository = caseRepository;
        _currentUserContext = currentUserContext;
        _unitOfWork = unitOfWork;
    }

    public async Task<bool> Handle(FinalizeCaseCommand request, CancellationToken cancellationToken)
    {
        var tumorCase = await _caseRepository.GetByIdWithFullTreeAsync(request.CaseId, cancellationToken);
        if (tumorCase == null)
        {
            throw new NotFoundException($"BrainTumorCase with ID '{request.CaseId}' was not found.");
        }

        // 1. Resolve Doctor CCHN (from current context or doctor entity)
        var doctorCchn = _currentUserContext.MaCchn ?? tumorCase.Doctor?.MaCchn;
        if (string.IsNullOrWhiteSpace(doctorCchn))
        {
            throw new DomainValidationException("Doctor must possess a certified CCHN (Chứng chỉ hành nghề) to digitally sign diagnosis.");
        }

        // 2. Mark Reviewed & Finalize Diagnosis
        tumorCase.MarkReviewed(request.DiagnosticConclusion);
        tumorCase.FinalizeDiagnosis(doctorCchn);

        // 3. Commit Unit of Work
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return true;
    }
}

