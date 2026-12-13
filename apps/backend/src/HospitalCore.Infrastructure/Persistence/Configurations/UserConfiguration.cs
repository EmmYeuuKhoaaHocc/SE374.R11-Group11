using HospitalCore.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace HospitalCore.Infrastructure.Persistence.Configurations;

public class UserConfiguration : IEntityTypeConfiguration<User>
{
    public void Configure(EntityTypeBuilder<User> builder)
    {
        builder.ToTable("users");

        builder.HasKey(u => u.Id);
        builder.Property(u => u.Id).HasColumnName("id");

        builder.Property(u => u.Cccd)
            .HasColumnName("cccd")
            .HasMaxLength(12)
            .IsRequired();

        builder.HasIndex(u => u.Cccd).IsUnique();

        builder.Property(u => u.FullName)
            .HasColumnName("full_name")
            .HasMaxLength(150)
            .IsRequired();

        builder.Property(u => u.Role)
            .HasColumnName("role")
            .HasConversion<string>()
            .HasMaxLength(30)
            .IsRequired();

        builder.Property(u => u.HospitalId)
            .HasColumnName("hospital_id")
            .IsRequired();

        builder.HasIndex(u => u.HospitalId);

        builder.Property(u => u.MaCchn)
            .HasColumnName("ma_cchn")
            .HasMaxLength(50);

        builder.Property(u => u.MaChucDanh)
            .HasColumnName("ma_chuc_danh")
            .HasMaxLength(30);

        builder.Property(u => u.TenChucDanh)
            .HasColumnName("ten_chuc_danh")
            .HasMaxLength(150);

        builder.Property(u => u.PhamViHoatDong)
            .HasColumnName("pham_vi_hoat_dong")
            .HasMaxLength(200);

        builder.Property(u => u.TitleTier)
            .HasColumnName("title_tier");

        builder.Property(u => u.LastAssignedAt)
            .HasColumnName("last_assigned_at");

        builder.HasIndex(u => new { u.HospitalId, u.IsActive, u.TitleTier });

        builder.Property(u => u.IsActive)
            .HasColumnName("is_active")
            .HasDefaultValue(true)
            .IsRequired();

        builder.Property(u => u.CreatedAt)
            .HasColumnName("created_at")
            .IsRequired();

        builder.Property(u => u.UpdatedAt)
            .HasColumnName("updated_at")
            .IsRequired();

        builder.HasOne(u => u.Hospital)
            .WithMany(h => h.Users)
            .HasForeignKey(u => u.HospitalId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

