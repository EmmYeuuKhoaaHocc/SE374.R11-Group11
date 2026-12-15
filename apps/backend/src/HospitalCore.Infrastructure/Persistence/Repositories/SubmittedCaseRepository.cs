using HospitalCore.Application.Common.Interfaces.Repositories;
using HospitalCore.Domain.Entities;
using HospitalCore.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace HospitalCore.Infrastructure.Persistence.Repositories;

public class SubmittedCaseRepository : ISubmittedCaseRepository
{
    private readonly HospitalDbContext _context;

    public SubmittedCaseRepository(HospitalDbContext context)
    {
        _context = context;
    }

    public async Task<SubmittedCase?> GetByIdAsync(Guid submissionId, CancellationToken ct = default)
    {
        return await _context.SubmittedCases.FindAsync(new object[] { submissionId }, ct);
    }

    public async Task<SubmittedCase?> GetByIdWithDetailsAsync(Guid submissionId, CancellationToken ct = default)
    {
        return await _context.SubmittedCases
            .Include(s => s.Case)
                .ThenInclude(c => c.Patient)
            .Include(s => s.Case)
                .ThenInclude(c => c.Scan)
            .Include(s => s.Submitter)
            .Include(s => s.Reviewer1)
            .Include(s => s.Reviewer2)
            .FirstOrDefaultAsync(s => s.Id == submissionId, ct);
    }

    public async Task<IReadOnlyList<SubmittedCase>> GetByCaseIdAsync(Guid caseId, CancellationToken ct = default)
    {
        return await _context.SubmittedCases
            .AsNoTracking()
            .Where(s => s.CaseId == caseId)
            .Include(s => s.Case)
                .ThenInclude(c => c.Patient)
            .Include(s => s.Submitter)
            .Include(s => s.Reviewer1)
            .Include(s => s.Reviewer2)
            .OrderByDescending(s => s.CreatedAt)
            .ToListAsync(ct);
    }

    public async Task<SubmittedCase?> GetLatestAcceptedByCaseIdAsync(Guid caseId, CancellationToken ct = default)
    {
        return await _context.SubmittedCases
            .AsNoTracking()
            .Where(s => s.CaseId == caseId && s.Status == SubmissionStatus.ACCEPTED)
            .Include(s => s.Submitter)
            .Include(s => s.Reviewer1)
            .Include(s => s.Reviewer2)
            .OrderByDescending(s => s.Reviewer2ReviewedAt ?? s.UpdatedAt)
            .FirstOrDefaultAsync(ct);
    }

    public async Task<IReadOnlyList<SubmittedCase>> GetBySubmitterIdAsync(Guid submitterId, CancellationToken ct = default)
    {
        return await _context.SubmittedCases
            .AsNoTracking()
            .Where(s => s.SubmitterId == submitterId)
            .Include(s => s.Case)
                .ThenInclude(c => c.Patient)
            .Include(s => s.Submitter)
            .Include(s => s.Reviewer1)
            .Include(s => s.Reviewer2)
            .OrderByDescending(s => s.CreatedAt)
            .ToListAsync(ct);
    }

    public async Task<IReadOnlyList<SubmittedCase>> GetByReviewerIdAsync(
        Guid reviewerId,
        bool includeCompleted = false,
        CancellationToken ct = default)
    {
        var query = _context.SubmittedCases
            .AsNoTracking()
            .Where(s => s.Reviewer1Id == reviewerId || s.Reviewer2Id == reviewerId);

        if (!includeCompleted)
        {
            query = query.Where(s =>
                (s.Reviewer1Id == reviewerId && s.Status == SubmissionStatus.IS_PENDING && s.Reviewer1Status == ReviewerDecisionStatus.PENDING) ||
                (s.Reviewer2Id == reviewerId && s.Status == SubmissionStatus.REVIEWER1_ACCEPTED && s.Reviewer2Status == ReviewerDecisionStatus.PENDING));
        }

        return await query
            .Include(s => s.Case)
                .ThenInclude(c => c.Patient)
            .Include(s => s.Submitter)
            .Include(s => s.Reviewer1)
            .Include(s => s.Reviewer2)
            .OrderByDescending(s => s.UpdatedAt)
            .ToListAsync(ct);
    }

    public async Task<IReadOnlyList<SubmittedCase>> GetReadyForTrainingAsync(CancellationToken ct = default)
    {
        return await _context.SubmittedCases
            .Include(s => s.Case)
            .Where(s =>
                s.Status == SubmissionStatus.ACCEPTED &&
                s.PreprocessStatus == PreprocessStatus.PREPROCESSED_NPY &&
                s.TrainedModelVersionId == null)
            .OrderBy(s => s.CreatedAt)
            .ToListAsync(ct);
    }

    public async Task<int> CountReadyForTrainingAsync(CancellationToken ct = default)
    {
        return await _context.SubmittedCases.CountAsync(
            s => s.Status == SubmissionStatus.ACCEPTED &&
                 s.PreprocessStatus == PreprocessStatus.PREPROCESSED_NPY &&
                 s.TrainedModelVersionId == null,
            ct);
    }

    public async Task<IReadOnlyList<SubmittedCase>> GetByIdsAsync(IEnumerable<Guid> ids, CancellationToken ct = default)
    {
        var idList = ids.Distinct().ToList();
        if (idList.Count == 0)
        {
            return Array.Empty<SubmittedCase>();
        }

        return await _context.SubmittedCases
            .Where(s => idList.Contains(s.Id))
            .ToListAsync(ct);
    }

    public async Task AddAsync(SubmittedCase submittedCase, CancellationToken ct = default)
    {
        await _context.SubmittedCases.AddAsync(submittedCase, ct);
    }

    public Task UpdateAsync(SubmittedCase submittedCase, CancellationToken ct = default)
    {
        _context.SubmittedCases.Update(submittedCase);
        return Task.CompletedTask;
    }
}
