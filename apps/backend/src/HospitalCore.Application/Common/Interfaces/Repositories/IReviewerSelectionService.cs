using HospitalCore.Domain.Entities;

namespace HospitalCore.Application.Common.Interfaces.Repositories;

public interface IReviewerSelectionService
{
    Task<User?> SelectReviewer1Async(
        Guid hospitalId,
        Guid submitterId,
        string? submitterMaChucDanh,
        int? submitterTitleTier,
        CancellationToken ct = default);

    Task<User?> SelectReviewer2Async(
        Guid hospitalId,
        Guid submitterId,
        Guid reviewer1Id,
        string? submitterMaChucDanh,
        int? submitterTitleTier,
        CancellationToken ct = default);
}
