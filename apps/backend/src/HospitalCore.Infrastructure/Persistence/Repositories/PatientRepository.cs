using HospitalCore.Application.Common.Interfaces.Repositories;
using HospitalCore.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace HospitalCore.Infrastructure.Persistence.Repositories;

public class PatientRepository : IPatientRepository
{
    private readonly HospitalDbContext _context;

    public PatientRepository(HospitalDbContext context)
    {
        _context = context;
    }

    public async Task<Patient?> GetByIdAsync(Guid patientId, CancellationToken ct = default)
    {
        return await _context.Patients.FindAsync(new object[] { patientId }, ct);
    }

    public async Task<Patient?> GetByCccdAsync(string cccd, CancellationToken ct = default)
    {
        var normalized = cccd.Trim();
        return await _context.Patients.FirstOrDefaultAsync(p => p.Cccd == normalized, ct);
    }

    public async Task AddAsync(Patient patient, CancellationToken ct = default)
    {
        await _context.Patients.AddAsync(patient, ct);
    }

    public Task UpdateAsync(Patient patient, CancellationToken ct = default)
    {
        _context.Patients.Update(patient);
        return Task.CompletedTask;
    }
}

