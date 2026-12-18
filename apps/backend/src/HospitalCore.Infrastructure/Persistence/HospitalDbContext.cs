using HospitalCore.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace HospitalCore.Infrastructure.Persistence;

public class HospitalDbContext : DbContext
{
    public DbSet<Hospital> Hospitals => Set<Hospital>();
    public DbSet<HospitalAdminAssignment> HospitalAdmins => Set<HospitalAdminAssignment>();
    public DbSet<User> Users => Set<User>();
    public DbSet<Patient> Patients => Set<Patient>();
    public DbSet<BrainTumorCase> Cases => Set<BrainTumorCase>();
    public DbSet<MriScan> Scans => Set<MriScan>();
    public DbSet<AiInference> Inferences => Set<AiInference>();
    public DbSet<SubmittedCase> SubmittedCases => Set<SubmittedCase>();
    public DbSet<ModelVersion> ModelVersions => Set<ModelVersion>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();

    public HospitalDbContext(DbContextOptions<HospitalDbContext> options) : base(options) { }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(HospitalDbContext).Assembly);
    }
}

