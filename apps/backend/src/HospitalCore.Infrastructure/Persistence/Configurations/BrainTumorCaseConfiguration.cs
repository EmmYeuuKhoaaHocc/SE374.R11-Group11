using HospitalCore.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace HospitalCore.Infrastructure.Persistence.Configurations;

public class BrainTumorCaseConfiguration : IEntityTypeConfiguration<BrainTumorCase>
{
    public void Configure(EntityTypeBuilder<BrainTumorCase> builder)
    {
        builder.ToTable("brain_tumor_cases");

        builder.HasKey(c => c.Id);
        builder.Property(c => c.Id).HasColumnName("id");

        builder.Property(c => c.CaseNumber)
            .HasColumnName("case_number")
            .HasMaxLength(50)
            .IsRequired();

        builder.HasIndex(c => c.CaseNumber).IsUnique();

        builder.Property(c => c.PatientId)
            .HasColumnName("patient_id")
            .IsRequired();

        builder.Property(c => c.DoctorId)
            .HasColumnName("doctor_id")
            .IsRequired();

        builder.Property(c => c.HospitalId)
            .HasColumnName("hospital_id")
            .IsRequired();

        builder.HasIndex(c => c.DoctorId);
        builder.HasIndex(c => c.HospitalId);
        builder.HasIndex(c => c.Status);

        builder.Property(c => c.Status)
            .HasColumnName("status")
            .HasConversion<string>()
            .HasMaxLength(30)
            .IsRequired();

        builder.Property(c => c.ClinicalNotes)
            .HasColumnName("clinical_notes");

        builder.Property(c => c.DiagnosticConclusion)
            .HasColumnName("diagnostic_conclusion");

        builder.Property(c => c.DoctorSignatureCchn)
            .HasColumnName("doctor_signature_cchn")
            .HasMaxLength(50);

        builder.Property(c => c.SignedAt)
            .HasColumnName("signed_at");

        builder.Property(c => c.CreatedAt)
            .HasColumnName("created_at")
            .IsRequired();

        builder.Property(c => c.UpdatedAt)
            .HasColumnName("updated_at")
            .IsRequired();

        builder.HasOne(c => c.Patient)
            .WithMany(p => p.Cases)
            .HasForeignKey(c => c.PatientId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(c => c.Doctor)
            .WithMany(u => u.DoctorCases)
            .HasForeignKey(c => c.DoctorId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(c => c.Hospital)
            .WithMany(h => h.Cases)
            .HasForeignKey(c => c.HospitalId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(c => c.Scan)
            .WithOne(s => s.Case)
            .HasForeignKey<MriScan>(s => s.CaseId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Ignore(c => c.DomainEvents);
    }
}

