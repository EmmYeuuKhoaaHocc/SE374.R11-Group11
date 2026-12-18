using HospitalCore.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace HospitalCore.Infrastructure.Persistence.Configurations;

public class SubmittedCaseConfiguration : IEntityTypeConfiguration<SubmittedCase>
{
    public void Configure(EntityTypeBuilder<SubmittedCase> builder)
    {
        builder.ToTable("submitted_cases");

        builder.HasKey(s => s.Id);
        builder.Property(s => s.Id).HasColumnName("id");

        builder.Property(s => s.CaseId).HasColumnName("case_id").IsRequired();
        builder.Property(s => s.SubmitterId).HasColumnName("submitter_id").IsRequired();
        builder.Property(s => s.HospitalId).HasColumnName("hospital_id").IsRequired();

        builder.Property(s => s.SegFilePath)
            .HasColumnName("seg_file_path")
            .HasMaxLength(500)
            .IsRequired();

        builder.Property(s => s.SubmitterNote)
            .HasColumnName("submitter_note")
            .HasMaxLength(1000);

        builder.Property(s => s.Status)
            .HasColumnName("status")
            .HasConversion<string>()
            .HasMaxLength(30)
            .IsRequired();

        builder.Property(s => s.Reviewer1Id).HasColumnName("reviewer1_id");
        builder.Property(s => s.Reviewer1Status)
            .HasColumnName("reviewer1_status")
            .HasConversion<string>()
            .HasMaxLength(20)
            .IsRequired();
        builder.Property(s => s.Reviewer1Note).HasColumnName("reviewer1_note").HasMaxLength(1000);
        builder.Property(s => s.Reviewer1ReviewedAt).HasColumnName("reviewer1_reviewed_at");

        builder.Property(s => s.Reviewer2Id).HasColumnName("reviewer2_id");
        builder.Property(s => s.Reviewer2Status)
            .HasColumnName("reviewer2_status")
            .HasConversion<string>()
            .HasMaxLength(20)
            .IsRequired();
        builder.Property(s => s.Reviewer2Note).HasColumnName("reviewer2_note").HasMaxLength(1000);
        builder.Property(s => s.Reviewer2ReviewedAt).HasColumnName("reviewer2_reviewed_at");

        builder.Property(s => s.PreprocessStatus)
            .HasColumnName("preprocess_status")
            .HasConversion<string>()
            .HasMaxLength(30)
            .IsRequired();
        builder.Property(s => s.NpyImagePath).HasColumnName("npy_image_path").HasMaxLength(500);
        builder.Property(s => s.NpySegPath).HasColumnName("npy_seg_path").HasMaxLength(500);
        builder.Property(s => s.NpyMetaPath).HasColumnName("npy_meta_path").HasMaxLength(500);
        builder.Property(s => s.FlairFingerprint).HasColumnName("flair_fingerprint").HasMaxLength(64);
        builder.Property(s => s.PreprocessError).HasColumnName("preprocess_error").HasMaxLength(2000);
        builder.Property(s => s.TrainedModelVersionId).HasColumnName("trained_model_version_id");

        builder.Property(s => s.CreatedAt).HasColumnName("created_at").IsRequired();
        builder.Property(s => s.UpdatedAt).HasColumnName("updated_at").IsRequired();

        builder.HasIndex(s => s.CaseId);
        builder.HasIndex(s => s.SubmitterId);
        builder.HasIndex(s => new { s.Reviewer1Id, s.Reviewer1Status });
        builder.HasIndex(s => new { s.Reviewer2Id, s.Reviewer2Status });
        builder.HasIndex(s => new { s.Status, s.PreprocessStatus, s.TrainedModelVersionId });

        builder.HasOne(s => s.Case)
            .WithMany()
            .HasForeignKey(s => s.CaseId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(s => s.Submitter)
            .WithMany()
            .HasForeignKey(s => s.SubmitterId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(s => s.Hospital)
            .WithMany()
            .HasForeignKey(s => s.HospitalId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(s => s.Reviewer1)
            .WithMany()
            .HasForeignKey(s => s.Reviewer1Id)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(s => s.Reviewer2)
            .WithMany()
            .HasForeignKey(s => s.Reviewer2Id)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(s => s.TrainedModelVersion)
            .WithMany()
            .HasForeignKey(s => s.TrainedModelVersionId)
            .OnDelete(DeleteBehavior.SetNull);
    }
}
