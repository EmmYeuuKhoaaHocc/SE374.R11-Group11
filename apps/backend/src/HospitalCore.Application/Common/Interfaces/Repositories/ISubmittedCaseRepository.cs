using HospitalCore.Domain.Entities;

namespace HospitalCore.Application.Common.Interfaces.Repositories;

public interface ISubmittedCaseRepository
{
    Task<SubmittedCase?> GetByIdAsync(Guid submissionId, CancellationToken ct = default);
    Task<SubmittedCase?> GetByIdWithDetailsAsync(Guid submissionId, CancellationToken ct = default);
    Task<IReadOnlyList<SubmittedCase>> GetByCaseIdAsync(Guid caseId, CancellationToken ct = default);
    Task<SubmittedCase?> GetLatestAcceptedByCaseIdAsync(Guid caseId, CancellationToken ct = default);
    Task<IReadOnlyList<SubmittedCase>> GetBySubmitterIdAsync(Guid submitterId, CancellationToken ct = default);
    Task<IReadOnlyList<SubmittedCase>> GetByReviewerIdAsync(Guid reviewerId, bool includeCompleted = false, CancellationToken ct = default);
    Task<IReadOnlyList<SubmittedCase>> GetReadyForTrainingAsync(CancellationToken ct = default);
    Task<int> CountReadyForTrainingAsync(CancellationToken ct = default);
    Task<IReadOnlyList<SubmittedCase>> GetByIdsAsync(IEnumerable<Guid> ids, CancellationToken ct = default);
    Task AddAsync(SubmittedCase submittedCase, CancellationToken ct = default);
    Task UpdateAsync(SubmittedCase submittedCase, CancellationToken ct = default);
}
