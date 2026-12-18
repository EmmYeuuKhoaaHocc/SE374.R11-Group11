using HospitalCore.Application.Common.Interfaces.Repositories;
using HospitalCore.Application.Common.Interfaces.Security;
using HospitalCore.Application.Common.Mediator;
using HospitalCore.Domain.Entities;

namespace HospitalCore.Application.Features.Submissions.Queries;

public record SubmissionItemDto(
    Guid Id,
    Guid CaseId,
    string CaseNumber,
    string PatientName,
    Guid SubmitterId,
    string SubmitterName,
    string? SubmitterTitleCode,
    string? SubmitterNote,
    string SegFilePath,
    string Status,
    Guid? Reviewer1Id,
    string? Reviewer1Name,
    string? Reviewer1TitleCode,
    string Reviewer1Status,
    string? Reviewer1Note,
    DateTimeOffset? Reviewer1ReviewedAt,
    Guid? Reviewer2Id,
    string? Reviewer2Name,
    string? Reviewer2TitleCode,
    string Reviewer2Status,
    string? Reviewer2Note,
    DateTimeOffset? Reviewer2ReviewedAt,
    string PreprocessStatus,
    string? PreprocessError,
    string? FlairFingerprint,
    Guid? TrainedModelVersionId,
    string? AssignedStageForViewer,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);

internal static class SubmissionDtoMapper
{
    public static SubmissionItemDto ToDto(SubmittedCase s, Guid? currentReviewerId = null)
    {
        string? stage = null;
        if (currentReviewerId.HasValue)
        {
            if (s.Reviewer1Id == currentReviewerId.Value) stage = "REVIEWER_1";
            else if (s.Reviewer2Id == currentReviewerId.Value) stage = "REVIEWER_2";
        }

        return new SubmissionItemDto(
            s.Id,
            s.CaseId,
            s.Case?.CaseNumber ?? string.Empty,
            s.Case?.Patient?.FullName ?? string.Empty,
            s.SubmitterId,
            s.Submitter?.FullName ?? string.Empty,
            s.Submitter?.MaChucDanh,
            s.SubmitterNote,
            s.SegFilePath,
            s.Status.ToString(),
            s.Reviewer1Id,
            s.Reviewer1?.FullName,
            s.Reviewer1?.MaChucDanh,
            s.Reviewer1Status.ToString(),
            s.Reviewer1Note,
            s.Reviewer1ReviewedAt,
            s.Reviewer2Id,
            s.Reviewer2?.FullName,
            s.Reviewer2?.MaChucDanh,
            s.Reviewer2Status.ToString(),
            s.Reviewer2Note,
            s.Reviewer2ReviewedAt,
            s.PreprocessStatus.ToString(),
            s.PreprocessError,
            s.FlairFingerprint,
            s.TrainedModelVersionId,
            stage,
            s.CreatedAt,
            s.UpdatedAt);
    }
}

public record GetMySubmissionsQuery : IRequest<IReadOnlyList<SubmissionItemDto>>;

public class GetMySubmissionsQueryHandler : IRequestHandler<GetMySubmissionsQuery, IReadOnlyList<SubmissionItemDto>>
{
    private readonly ISubmittedCaseRepository _repo;
    private readonly ICurrentUserContext _currentUser;

    public GetMySubmissionsQueryHandler(ISubmittedCaseRepository repo, ICurrentUserContext currentUser)
    {
        _repo = repo;
        _currentUser = currentUser;
    }

    public async Task<IReadOnlyList<SubmissionItemDto>> Handle(GetMySubmissionsQuery request, CancellationToken cancellationToken)
    {
        var userId = _currentUser.UserId
            ?? throw new UnauthorizedAccessException("Authentication required.");
        var rows = await _repo.GetBySubmitterIdAsync(userId, cancellationToken);
        return rows.Select(r => SubmissionDtoMapper.ToDto(r)).ToList();
    }
}

public record GetPendingReviewsQuery(bool IncludeCompleted = false) : IRequest<IReadOnlyList<SubmissionItemDto>>;

public class GetPendingReviewsQueryHandler : IRequestHandler<GetPendingReviewsQuery, IReadOnlyList<SubmissionItemDto>>
{
    private readonly ISubmittedCaseRepository _repo;
    private readonly ICurrentUserContext _currentUser;

    public GetPendingReviewsQueryHandler(ISubmittedCaseRepository repo, ICurrentUserContext currentUser)
    {
        _repo = repo;
        _currentUser = currentUser;
    }

    public async Task<IReadOnlyList<SubmissionItemDto>> Handle(GetPendingReviewsQuery request, CancellationToken cancellationToken)
    {
        var userId = _currentUser.UserId
            ?? throw new UnauthorizedAccessException("Authentication required.");
        var rows = await _repo.GetByReviewerIdAsync(userId, request.IncludeCompleted, cancellationToken);
        return rows.Select(r => SubmissionDtoMapper.ToDto(r, userId)).ToList();
    }
}

public record GetCaseSubmissionsQuery(Guid CaseId) : IRequest<IReadOnlyList<SubmissionItemDto>>;

public class GetCaseSubmissionsQueryHandler : IRequestHandler<GetCaseSubmissionsQuery, IReadOnlyList<SubmissionItemDto>>
{
    private readonly ISubmittedCaseRepository _repo;

    public GetCaseSubmissionsQueryHandler(ISubmittedCaseRepository repo)
    {
        _repo = repo;
    }

    public async Task<IReadOnlyList<SubmissionItemDto>> Handle(GetCaseSubmissionsQuery request, CancellationToken cancellationToken)
    {
        var rows = await _repo.GetByCaseIdAsync(request.CaseId, cancellationToken);
        return rows.Select(r => SubmissionDtoMapper.ToDto(r)).ToList();
    }
}
