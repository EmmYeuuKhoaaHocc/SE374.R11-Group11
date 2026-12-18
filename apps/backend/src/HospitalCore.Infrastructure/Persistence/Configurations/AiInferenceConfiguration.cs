using HospitalCore.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace HospitalCore.Infrastructure.Persistence.Configurations;

public class AiInferenceConfiguration : IEntityTypeConfiguration<AiInference>
{
    public void Configure(EntityTypeBuilder<AiInference> builder)
    {
        builder.ToTable("ai_inferences");

        builder.HasKey(i => i.Id);
        builder.Property(i => i.Id).HasColumnName("id");

        builder.Property(i => i.ScanId)
            .HasColumnName("scan_id")
            .IsRequired();

        builder.HasIndex(i => i.ScanId);

        builder.Property(i => i.TaskId)
            .HasColumnName("task_id")
            .HasMaxLength(64)
            .IsRequired();

        builder.HasIndex(i => i.TaskId).IsUnique();

        builder.Property(i => i.Status)
            .HasColumnName("status")
            .HasMaxLength(20)
            .IsRequired();

        builder.Property(i => i.P05MaskPath)
            .HasColumnName("p05_mask_path")
            .IsRequired();

        builder.Property(i => i.P50MaskPath)
            .HasColumnName("p50_mask_path")
            .IsRequired();

        builder.Property(i => i.P95MaskPath)
            .HasColumnName("p95_mask_path")
            .IsRequired();

        builder.Property(i => i.MetricsJson)
            .HasColumnName("metrics_json")
            .HasColumnType("jsonb")
            .IsRequired();

        builder.Property(i => i.ExecutionDurationMs)
            .HasColumnName("execution_duration_ms")
            .IsRequired();

        builder.Property(i => i.CreatedAt)
            .HasColumnName("created_at")
            .IsRequired();
    }
}

