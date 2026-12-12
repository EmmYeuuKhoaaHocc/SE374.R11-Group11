using HospitalCore.Application.Common.Interfaces.Repositories;
using HospitalCore.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace HospitalCore.Infrastructure.Persistence.Repositories;

public class UserRepository : IUserRepository
{
    private readonly HospitalDbContext _context;

    public UserRepository(HospitalDbContext context)
    {
        _context = context;
    }

    public async Task<User?> GetByIdAsync(Guid userId, CancellationToken ct = default)
    {
        return await _context.Users.FindAsync(new object[] { userId }, ct);
    }

    public async Task<User?> GetByCccdAsync(string cccd, CancellationToken ct = default)
    {
        return await _context.Users.FirstOrDefaultAsync(u => u.Cccd == cccd.Trim(), ct);
    }

    public async Task<IReadOnlyList<User>> GetByHospitalIdAsync(Guid hospitalId, CancellationToken ct = default)
    {
        return await _context.Users
            .Where(u => u.HospitalId == hospitalId)
            .OrderBy(u => u.MaChucDanh)
            .ThenBy(u => u.FullName)
            .ToListAsync(ct);
    }

    public async Task AddAsync(User user, CancellationToken ct = default)
    {
        await _context.Users.AddAsync(user, ct);
    }

    public Task UpdateAsync(User user, CancellationToken ct = default)
    {
        _context.Users.Update(user);
        return Task.CompletedTask;
    }
}

