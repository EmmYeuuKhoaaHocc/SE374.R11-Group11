using HospitalCore.Application.Common.Exceptions;
using HospitalCore.Application.Common.Interfaces.Inference;
using HospitalCore.Application.Common.Interfaces.Repositories;
using HospitalCore.Application.Common.Interfaces.Security;
using HospitalCore.Application.Common.Mediator;
using HospitalCore.Domain.Entities;
using HospitalCore.Domain.Enums;
using HospitalCore.Domain.Exceptions;

namespace HospitalCore.Application.Features.Submissions.ReviewSubmittedCase;

public record ReviewSubmittedCaseResult(
    Guid SubmissionId,
    string Status,
    string Reviewer1Status,
    string? Reviewer1Note,
    Guid? Reviewer2Id,
    string? Reviewer2Name,
    string Reviewer2Status,
    string? Reviewer2Note,
    string PreprocessStatus);

public record ReviewSubmittedCaseCommand(
    Guid SubmissionId,
    string Decision,
    string? Note) : IRequest<ReviewSubmittedCaseResult>;

public class ReviewSubmittedCaseCommandHandler
    : IRequestHandler<ReviewSubmittedCaseCommand, ReviewSubmittedCaseResult>
{
    private readonly ISubmittedCaseRepository _submittedCaseRepository;
    private readonly IUserRepository _userRepository;
    private readonly IReviewerSelectionService _reviewerSelectionService;
    private readonly IInferencePipelineService _inferencePipelineService;
    private readonly ICurrentUserContext _currentUser;
    private readonly IUnitOfWork _unitOfWork;

    public ReviewSubmittedCaseCommandHandler(
        ISubmittedCaseRepository submittedCaseRepository,
        IUserRepository userRepository,
        IReviewerSelectionService reviewerSelectionService,
        IInferencePipelineService inferencePipelineService,
        ICurrentUserContext currentUser,
        IUnitOfWork unitOfWork)
    {
        _submittedCaseRepository = submittedCaseRepository;
        _userRepository = userRepository;
        _reviewerSelectionService = reviewerSelectionService;
        _inferencePipelineService = inferencePipelineService;
        _currentUser = currentUser;
        _unitOfWork = unitOfWork;
    }

    public async Task<ReviewSubmittedCaseResult> Handle(
        ReviewSubmittedCaseCommand request,
        CancellationToken cancellationToken)
    {
        var userId = _currentUser.UserId
            ?? throw new UnauthorizedAccessException("User must be authenticated to review submissions.");

        var submission = await _submittedCaseRepository.GetByIdWithDetailsAsync(request.SubmissionId, cancellationToken)
            ?? throw new NotFoundException(nameof(SubmittedCase), request.SubmissionId);

        var decision = (request.Decision ?? string.Empty).Trim().ToUpperInvariant();
        if (decision is not ("ACCEPT" or "REJECT"))
        {
            throw new DomainValidationException("Quyết định phải là ACCEPT hoặc REJECT.");
        }

        string? r2Name = submission.Reviewer2?.FullName;
        var shouldTriggerPreprocess = false;

        if (submission.Status == SubmissionStatus.IS_PENDING &&
            submission.Reviewer1Status == ReviewerDecisionStatus.PENDING)
        {
            if (submission.Reviewer1Id != userId)
            {
                throw new PermissionDeniedException("Chỉ Reviewer 1 được phân công mới có quyền duyệt ở giai đoạn này.");
            }

            if (decision == "REJECT")
            {
                submission.RejectByReviewer1(request.Note ?? string.Empty);
            }
            else
            {
                var reviewer2 = await _reviewerSelectionService.SelectReviewer2Async(
                    submission.HospitalId,
                    submission.SubmitterId,
                    submission.Reviewer1Id!.Value,
                    submission.Submitter.MaChucDanh,
                    submission.Submitter.TitleTier,
                    cancellationToken);

                if (reviewer2 == null)
                {
                    throw new DomainValidationException(
                        "Không tìm thấy bác sĩ đủ điều kiện duyệt cấp 2 (khác người nộp và Reviewer 1) trong cùng bệnh viện.");
                }

                submission.AcceptByReviewer1(reviewer2.Id, request.Note);
                reviewer2.RecordReviewAssignment();
                r2Name = reviewer2.FullName;
                await _userRepository.UpdateAsync(reviewer2, cancellationToken);
            }
        }
        else if (submission.Status == SubmissionStatus.REVIEWER1_ACCEPTED &&
                 submission.Reviewer2Status == ReviewerDecisionStatus.PENDING)
        {
            if (submission.Reviewer2Id != userId)
            {
                throw new PermissionDeniedException("Chỉ Reviewer 2 được phân công mới có quyền duyệt ở giai đoạn này.");
            }

            if (decision == "REJECT")
            {
                submission.RejectByReviewer2(request.Note ?? string.Empty);
            }
            else
            {
                submission.AcceptByReviewer2(request.Note);
                shouldTriggerPreprocess = true;
            }
        }
        else
        {
            throw new DomainValidationException($"Bản nộp hiện đang ở trạng thái {submission.Status} và không thể duyệt thêm.");
        }

        await _submittedCaseRepository.UpdateAsync(submission, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        if (shouldTriggerPreprocess)
        {
            _inferencePipelineService.EnqueuePreprocess(submission.Id);
        }

        return new ReviewSubmittedCaseResult(
            submission.Id,
            submission.Status.ToString(),
            submission.Reviewer1Status.ToString(),
            submission.Reviewer1Note,
            submission.Reviewer2Id,
            r2Name,
            submission.Reviewer2Status.ToString(),
            submission.Reviewer2Note,
            submission.PreprocessStatus.ToString());
    }
}
