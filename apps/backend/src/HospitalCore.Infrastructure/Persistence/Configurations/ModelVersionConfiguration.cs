using HospitalCore.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace HospitalCore.Infrastructure.Persistence.Configurations;

public class ModelVersionConfiguration : IEntityTypeConfiguration<ModelVersion>
{
    public void Configure(EntityTypeBuilder<ModelVersion> builder)
    {
        builder.ToTable("model_versions");

        builder.HasKey(m => m.Id);
        builder.Property(m => m.Id).HasColumnName("id");

        builder.Property(m => m.Version).HasColumnName("version").HasMaxLength(50).IsRequired();
        builder.HasIndex(m => m.Version).IsUnique();

        builder.Property(m => m.BaseVersion).HasColumnName("base_version").HasMaxLength(50);
        builder.Property(m => m.WeightsS3Key).HasColumnName("weights_s3_key").HasMaxLength(500).IsRequired();
        builder.Property(m => m.CalibrationS3Key).HasColumnName("calibration_s3_key").HasMaxLength(500).IsRequired();
        builder.Property(m => m.ManifestS3Key).HasColumnName("manifest_s3_key").HasMaxLength(500);

        builder.Property(m => m.Status)
            .HasColumnName("status")
            .HasConversion<string>()
            .HasMaxLength(30)
            .IsRequired();

        builder.Property(m => m.IsActive).HasColumnName("is_active").HasDefaultValue(false).IsRequired();
        builder.HasIndex(m => m.IsActive);

        builder.Property(m => m.DiceWt).HasColumnName("dice_wt");
        builder.Property(m => m.DiceTc).HasColumnName("dice_tc");
        builder.Property(m => m.DiceEt).HasColumnName("dice_et");
        builder.Property(m => m.DiceMean).HasColumnName("dice_mean");
        builder.Property(m => m.CoverageWt).HasColumnName("coverage_wt");
        builder.Property(m => m.CoverageTc).HasColumnName("coverage_tc");
        builder.Property(m => m.CoverageEt).HasColumnName("coverage_et");
        builder.Property(m => m.CalibrationJson).HasColumnName("calibration_json");
        builder.Property(m => m.WiseFtLambda).HasColumnName("wise_ft_lambda");
        builder.Property(m => m.NewCasesCount).HasColumnName("new_cases_count");
        builder.Property(m => m.ReplayCasesCount).HasColumnName("replay_cases_count");
        builder.Property(m => m.Notes).HasColumnName("notes").HasMaxLength(1000);
        builder.Property(m => m.ErrorMessage).HasColumnName("error_message").HasMaxLength(2000);
        builder.Property(m => m.CreatedAt).HasColumnName("created_at").IsRequired();
        builder.Property(m => m.ActivatedAt).HasColumnName("activated_at");
    }
}
