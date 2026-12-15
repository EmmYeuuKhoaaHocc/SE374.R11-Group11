using HospitalCore.Application.Common.Interfaces.Repositories;
using HospitalCore.Domain.Entities;
using HospitalCore.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace HospitalCore.Infrastructure.Persistence.Repositories;

public class ReviewerSelectionService : IReviewerSelectionService
{
    private readonly HospitalDbContext _context;

    public ReviewerSelectionService(HospitalDbContext context)
    {
        _context = context;
    }

    public Task<User?> SelectReviewer1Async(
        Guid hospitalId,
        Guid submitterId,
        string? submitterMaChucDanh,
        int? submitterTitleTier,
        CancellationToken ct = default)
    {
        return SelectInternalAsync(
            hospitalId,
            submitterId,
            excludeReviewerId: null,
            submitterMaChucDanh,
            submitterTitleTier,
            stage: 1,
            ct);
    }

    public Task<User?> SelectReviewer2Async(
        Guid hospitalId,
        Guid submitterId,
        Guid reviewer1Id,
        string? submitterMaChucDanh,
        int? submitterTitleTier,
        CancellationToken ct = default)
    {
        return SelectInternalAsync(
            hospitalId,
            submitterId,
            excludeReviewerId: reviewer1Id,
            submitterMaChucDanh,
            submitterTitleTier,
            stage: 2,
            ct);
    }

    private async Task<User?> SelectInternalAsync(
        Guid hospitalId,
        Guid submitterId,
        Guid? excludeReviewerId,
        string? submitterMaChucDanh,
        int? submitterTitleTier,
        int stage,
        CancellationToken ct)
    {
        var candidates = await _context.Users
            .Where(u =>
                u.HospitalId == hospitalId &&
                u.IsActive &&
                (u.Role == UserRole.DOCTOR_USER || u.Role == UserRole.HOSPITAL_ADMIN) &&
                !string.IsNullOrWhiteSpace(u.MaCchn) &&
                u.Id != submitterId &&
                (!excludeReviewerId.HasValue || u.Id != excludeReviewerId.Value))
            .ToListAsync(ct);

        if (candidates.Count == 0)
        {
            return null;
        }

        // Compute active pending load across Reviewer 1 & Reviewer 2 queues in one query
        var pendingR1 = await _context.SubmittedCases
            .AsNoTracking()
            .Where(s =>
                s.HospitalId == hospitalId &&
                s.Status == SubmissionStatus.IS_PENDING &&
                s.Reviewer1Status == ReviewerDecisionStatus.PENDING &&
                s.Reviewer1Id != null)
            .GroupBy(s => s.Reviewer1Id!.Value)
            .Select(g => new { ReviewerId = g.Key, Count = g.Count() })
            .ToListAsync(ct);

        var pendingR2 = await _context.SubmittedCases
            .AsNoTracking()
            .Where(s =>
                s.HospitalId == hospitalId &&
                s.Status == SubmissionStatus.REVIEWER1_ACCEPTED &&
                s.Reviewer2Status == ReviewerDecisionStatus.PENDING &&
                s.Reviewer2Id != null)
            .GroupBy(s => s.Reviewer2Id!.Value)
            .Select(g => new { ReviewerId = g.Key, Count = g.Count() })
            .ToListAsync(ct);

        var loadByUser = new Dictionary<Guid, int>();
        foreach (var row in pendingR1)
        {
            loadByUser[row.ReviewerId] = loadByUser.GetValueOrDefault(row.ReviewerId) + row.Count;
        }
        foreach (var row in pendingR2)
        {
            loadByUser[row.ReviewerId] = loadByUser.GetValueOrDefault(row.ReviewerId) + row.Count;
        }

        int GetTier(User u) => u.TitleTier ?? User.ComputeTitleTier(u.MaChucDanh) ?? 99;
        bool IsGroup01(User u) => !string.IsNullOrWhiteSpace(u.MaChucDanh) &&
            u.MaChucDanh.StartsWith("V.08.01.", StringComparison.OrdinalIgnoreCase);
        bool IsGroup02(User u) => !string.IsNullOrWhiteSpace(u.MaChucDanh) &&
            u.MaChucDanh.StartsWith("V.08.02.", StringComparison.OrdinalIgnoreCase);

        var effectiveSubmitterTier = submitterTitleTier ?? User.ComputeTitleTier(submitterMaChucDanh) ?? 3;
        var isSubmitterGroup01Tier1 =
            !string.IsNullOrWhiteSpace(submitterMaChucDanh) &&
            string.Equals(submitterMaChucDanh.Trim(), "V.08.01.01", StringComparison.OrdinalIgnoreCase);

        var group01Tier1 = candidates.Where(u => IsGroup01(u) && GetTier(u) == 1).ToList();
        var group01Tier2 = candidates.Where(u => IsGroup01(u) && GetTier(u) == 2).ToList();
        var group02Tier1 = candidates.Where(u => IsGroup02(u) && GetTier(u) == 1).ToList();
        var group02Tier2 = candidates.Where(u => IsGroup02(u) && GetTier(u) == 2).ToList();
        var group02UpToTier2 = candidates.Where(u => IsGroup02(u) && GetTier(u) <= 2).ToList();

        List<User> selectedPool;

        if (stage == 1)
        {
            if (isSubmitterGroup01Tier1 || effectiveSubmitterTier == 1)
            {
                // Submitter is Grade I (V.08.01.01) -> requires another V.08.01.01;
                // fallback to V.08.02.xx (tier <= 2) when hospital only has 1 V.08.01.01.
                if (group01Tier1.Count > 0)
                {
                    selectedPool = group01Tier1;
                }
                else if (group02Tier1.Count > 0)
                {
                    selectedPool = group02Tier1;
                }
                else
                {
                    selectedPool = group02UpToTier2;
                }
            }
            else
            {
                // Submitter is V.08.01.02 / V.08.01.03 -> Reviewer 1 prefers V.08.01.02;
                // if none, prefer preserving a lone V.08.01.01 for Reviewer 2 by using V.08.02 (tier <= 2) or another tier-1.
                if (group01Tier2.Count > 0)
                {
                    selectedPool = group01Tier2;
                }
                else if (group01Tier1.Count >= 2)
                {
                    selectedPool = group01Tier1;
                }
                else if (group02Tier2.Count > 0)
                {
                    selectedPool = group02Tier2;
                }
                else if (group02UpToTier2.Count > 0)
                {
                    selectedPool = group02UpToTier2;
                }
                else
                {
                    selectedPool = group01Tier1;
                }
            }
        }
        else
        {
            // Stage 2: requires Grade I (V.08.01.01); fallback to V.08.02.xx (tier <= 2) if hospital lacks a second Grade I doctor.
            if (group01Tier1.Count > 0)
            {
                selectedPool = group01Tier1;
            }
            else if (group02Tier1.Count > 0)
            {
                selectedPool = group02Tier1;
            }
            else
            {
                selectedPool = group02UpToTier2;
            }
        }

        if (selectedPool.Count == 0)
        {
            return null;
        }

        return selectedPool
            .OrderBy(u => loadByUser.GetValueOrDefault(u.Id))
            .ThenBy(u => u.LastAssignedAt ?? DateTimeOffset.MinValue)
            .ThenBy(u => u.Id)
            .First();
    }
}
