using HospitalCore.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace HospitalCore.Infrastructure.Persistence.Configurations;

public class MriScanConfiguration : IEntityTypeConfiguration<MriScan>
{
    public void Configure(EntityTypeBuilder<MriScan> builder)
    {
        builder.ToTable("mri_scans");

        builder.HasKey(s => s.Id);
        builder.Property(s => s.Id).HasColumnName("id");

        builder.Property(s => s.CaseId)
            .HasColumnName("case_id")
            .IsRequired();

        builder.HasIndex(s => s.CaseId).IsUnique();

        builder.Property(s => s.FlairPath)
            .HasColumnName("flair_path")
            .IsRequired();

        builder.Property(s => s.T1Path)
            .HasColumnName("t1_path")
            .IsRequired();

        builder.Property(s => s.T1cePath)
            .HasColumnName("t1ce_path")
            .IsRequired();

        builder.Property(s => s.T2Path)
            .HasColumnName("t2_path")
            .IsRequired();

        builder.Property(s => s.VoxelSpacingX)
            .HasColumnName("voxel_spacing_x")
            .HasDefaultValue(1.0)
            .IsRequired();

        builder.Property(s => s.VoxelSpacingY)
            .HasColumnName("voxel_spacing_y")
            .HasDefaultValue(1.0)
            .IsRequired();

        builder.Property(s => s.VoxelSpacingZ)
            .HasColumnName("voxel_spacing_z")
            .HasDefaultValue(1.0)
            .IsRequired();

        builder.Property(s => s.FilesChecksumSha256)
            .HasColumnName("files_checksum_sha256")
            .HasMaxLength(64)
            .IsRequired();

        builder.Property(s => s.CreatedAt)
            .HasColumnName("created_at")
            .IsRequired();

        builder.HasOne(s => s.Inference)
            .WithOne(i => i.Scan)
            .HasForeignKey<AiInference>(i => i.ScanId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

