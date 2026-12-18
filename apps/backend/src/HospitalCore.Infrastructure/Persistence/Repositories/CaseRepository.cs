using HospitalCore.Application.Common.Interfaces.Repositories;
using HospitalCore.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace HospitalCore.Infrastructure.Persistence.Repositories;

public class CaseRepository : ICaseRepository
{
    private readonly HospitalDbContext _context;

    public CaseRepository(HospitalDbContext context)
    {
        _context = context;
    }

    public async Task<BrainTumorCase?> GetByIdWithFullTreeAsync(Guid caseId, CancellationToken ct = default)
    {
        return await _context.Cases
            .Include(c => c.Patient)
            .Include(c => c.Doctor)
            .Include(c => c.Hospital)
            .Include(c => c.Scan)
                .ThenInclude(s => s!.Inference)
            .FirstOrDefaultAsync(c => c.Id == caseId, ct);
    }

    public async Task<BrainTumorCase?> GetByIdAsync(Guid caseId, CancellationToken ct = default)
    {
        return await _context.Cases.FindAsync(new object[] { caseId }, ct);
    }

    public async Task<IReadOnlyList<BrainTumorCase>> GetDoctorCasesAsync(
        Guid doctorId,
        int page,
        int pageSize,
        CancellationToken ct = default)
    {
        return await _context.Cases
            .AsNoTracking()
            .Where(c => c.DoctorId == doctorId)
            .Include(c => c.Patient)
            .OrderByDescending(c => c.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);
    }

    public async Task AddAsync(BrainTumorCase tumorCase, CancellationToken ct = default)
    {
        await _context.Cases.AddAsync(tumorCase, ct);
    }

    public Task UpdateAsync(BrainTumorCase tumorCase, CancellationToken ct = default)
    {
        _context.Cases.Update(tumorCase);
        return Task.CompletedTask;
    }

    public async Task AddScanAsync(MriScan scan, CancellationToken ct = default)
    {
        await _context.Scans.AddAsync(scan, ct);
    }

    public async Task AddInferenceAsync(AiInference inference, CancellationToken ct = default)
    {
        await _context.Inferences.AddAsync(inference, ct);
    }
}

