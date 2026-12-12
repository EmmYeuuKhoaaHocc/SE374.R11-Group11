using HospitalCore.Application.Common.Interfaces.Repositories;
using HospitalCore.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace HospitalCore.Infrastructure.Persistence.Repositories;

public class HospitalRepository : IHospitalRepository
{
    private readonly HospitalDbContext _context;

    public HospitalRepository(HospitalDbContext context)
    {
        _context = context;
    }

    public async Task<Hospital?> GetByIdAsync(Guid hospitalId, CancellationToken ct = default)
    {
        return await _context.Hospitals.FindAsync(new object[] { hospitalId }, ct);
    }

    public async Task<Hospital?> GetByMaCskcbAsync(string maCskcb, CancellationToken ct = default)
    {
        return await _context.Hospitals
            .AsNoTracking()
            .FirstOrDefaultAsync(h => h.MaCskcb == maCskcb.Trim(), ct);
    }

    public async Task<Hospital?> GetTrackedByMaCskcbAsync(string maCskcb, CancellationToken ct = default)
    {
        return await _context.Hospitals
            .FirstOrDefaultAsync(h => h.MaCskcb == maCskcb.Trim(), ct);
    }

    public async Task<IReadOnlyList<Hospital>> GetAllAsync(CancellationToken ct = default)
    {
        return await _context.Hospitals
            .AsNoTracking()
            .OrderBy(h => h.Name)
            .ToListAsync(ct);
    }

    public async Task<bool> IsHospitalAdminAsync(string maCskcb, string cccd, string? maCchn = null, CancellationToken ct = default)
    {
        var cleanCode = maCskcb.Trim();
        var cleanCccd = cccd.Trim();
        var cleanCchn = string.IsNullOrWhiteSpace(maCchn) ? null : maCchn.Trim().ToUpperInvariant();

        return await _context.HospitalAdmins
            .AsNoTracking()
            .AnyAsync(
                a => a.MaCskcb == cleanCode &&
                     (a.Cccd == cleanCccd || (cleanCchn != null && a.MaCchn == cleanCchn)),
                ct);
    }

    public async Task AddAsync(Hospital hospital, CancellationToken ct = default)
    {
        await _context.Hospitals.AddAsync(hospital, ct);
    }

    public Task UpdateAsync(Hospital hospital, CancellationToken ct = default)
    {
        _context.Hospitals.Update(hospital);
        return Task.CompletedTask;
    }
}

