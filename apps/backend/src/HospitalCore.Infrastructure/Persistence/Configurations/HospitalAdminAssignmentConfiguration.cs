using HospitalCore.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace HospitalCore.Infrastructure.Persistence.Configurations;

public class HospitalAdminAssignmentConfiguration : IEntityTypeConfiguration<HospitalAdminAssignment>
{
    private static readonly DateTimeOffset SeedTimestamp = new(2026, 11, 17, 0, 0, 0, TimeSpan.Zero);

    public void Configure(EntityTypeBuilder<HospitalAdminAssignment> builder)
    {
        builder.ToTable("hospital_admins");

        builder.HasKey(a => a.Id);
        builder.Property(a => a.Id).HasColumnName("id");

        builder.Property(a => a.MaCskcb)
            .HasColumnName("ma_cskcb")
            .HasMaxLength(20)
            .IsRequired();

        builder.Property(a => a.Cccd)
            .HasColumnName("cccd")
            .HasMaxLength(12)
            .IsRequired();

        builder.Property(a => a.MaCchn)
            .HasColumnName("ma_cchn")
            .HasMaxLength(50)
            .IsRequired();

        builder.Property(a => a.FullName)
            .HasColumnName("full_name")
            .HasMaxLength(150);

        builder.Property(a => a.CreatedAt)
            .HasColumnName("created_at")
            .IsRequired();

        builder.HasIndex(a => a.MaCskcb);
        builder.HasIndex(a => a.Cccd).IsUnique();
        builder.HasIndex(a => new { a.MaCskcb, a.Cccd }).IsUnique();

        builder.HasData(
            new
            {
                Id = Guid.Parse("11111111-1111-1111-1111-111111110001"),
                MaCskcb = "79024",
                Cccd = "001200099999",
                MaCchn = "004512/BYT-CCHN",
                FullName = "BS. TRẦN MINH TÂM",
                CreatedAt = SeedTimestamp
            },
            new
            {
                Id = Guid.Parse("11111111-1111-1111-1111-111111110002"),
                MaCskcb = "01001",
                Cccd = "001200088888",
                MaCchn = "008891/BYT-CCHN",
                FullName = "BS. LE THI MAI",
                CreatedAt = SeedTimestamp
            },
            new
            {
                Id = Guid.Parse("11111111-1111-1111-1111-111111110003"),
                MaCskcb = "79011",
                Cccd = "001200055555",
                MaCchn = "003344/BYT-CCHN",
                FullName = "BS. NGUYỄN VĂN ĐỨC",
                CreatedAt = SeedTimestamp
            },
            new
            {
                Id = Guid.Parse("11111111-1111-1111-1111-111111110004"),
                MaCskcb = "01015",
                Cccd = "001200044444",
                MaCchn = "007788/BYT-CCHN",
                FullName = "BS. VŨ THỊ HƯƠNG",
                CreatedAt = SeedTimestamp
            },
            new
            {
                Id = Guid.Parse("11111111-1111-1111-1111-111111110005"),
                MaCskcb = "48001",
                Cccd = "001200048001",
                MaCchn = "048001/BYT-CCHN",
                FullName = "BS. ĐẶNG QUỐC BẢO",
                CreatedAt = SeedTimestamp
            }
        );
    }
}
