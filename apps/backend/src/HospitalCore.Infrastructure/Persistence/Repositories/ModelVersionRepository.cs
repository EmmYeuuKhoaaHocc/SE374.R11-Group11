using HospitalCore.Application.Common.Interfaces.Repositories;
using HospitalCore.Domain.Entities;
using HospitalCore.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace HospitalCore.Infrastructure.Persistence.Repositories;

public class ModelVersionRepository : IModelVersionRepository
{
    private readonly HospitalDbContext _context;

    public ModelVersionRepository(HospitalDbContext context)
    {
        _context = context;
    }

    public async Task<ModelVersion?> GetActiveAsync(CancellationToken ct = default)
    {
        return await _context.ModelVersions
            .Where(m => m.IsActive)
            .OrderByDescending(m => m.ActivatedAt ?? m.CreatedAt)
            .FirstOrDefaultAsync(ct);
    }

    public async Task<ModelVersion?> GetByIdAsync(Guid id, CancellationToken ct = default)
    {
        return await _context.ModelVersions.FindAsync(new object[] { id }, ct);
    }

    public async Task<ModelVersion?> GetByVersionAsync(string version, CancellationToken ct = default)
    {
        return await _context.ModelVersions.FirstOrDefaultAsync(m => m.Version == version.Trim(), ct);
    }

    public async Task<IReadOnlyList<ModelVersion>> GetAllOrderedAsync(CancellationToken ct = default)
    {
        return await _context.ModelVersions
            .AsNoTracking()
            .OrderByDescending(m => m.CreatedAt)
            .ToListAsync(ct);
    }

    public async Task<bool> HasTrainingInProgressAsync(CancellationToken ct = default)
    {
        return await _context.ModelVersions.AnyAsync(m => m.Status == ModelVersionStatus.TRAINING, ct);
    }

    public async Task AddAsync(ModelVersion modelVersion, CancellationToken ct = default)
    {
        await _context.ModelVersions.AddAsync(modelVersion, ct);
    }

    public Task UpdateAsync(ModelVersion modelVersion, CancellationToken ct = default)
    {
        _context.ModelVersions.Update(modelVersion);
        return Task.CompletedTask;
    }

    public async Task DeactivateAllExceptAsync(Guid activeModelVersionId, CancellationToken ct = default)
    {
        var others = await _context.ModelVersions
            .Where(m => m.IsActive && m.Id != activeModelVersionId)
            .ToListAsync(ct);

        foreach (var item in others)
        {
            item.Deactivate();
        }
    }
}
