using HospitalCore.Domain.Entities;

namespace HospitalCore.Application.Common.Interfaces.Repositories;

public interface IModelVersionRepository
{
    Task<ModelVersion?> GetActiveAsync(CancellationToken ct = default);
    Task<ModelVersion?> GetByIdAsync(Guid id, CancellationToken ct = default);
    Task<ModelVersion?> GetByVersionAsync(string version, CancellationToken ct = default);
    Task<IReadOnlyList<ModelVersion>> GetAllOrderedAsync(CancellationToken ct = default);
    Task<bool> HasTrainingInProgressAsync(CancellationToken ct = default);
    Task AddAsync(ModelVersion modelVersion, CancellationToken ct = default);
    Task UpdateAsync(ModelVersion modelVersion, CancellationToken ct = default);
    Task DeactivateAllExceptAsync(Guid activeModelVersionId, CancellationToken ct = default);
}
