using HospitalCore.Domain.Common;
using HospitalCore.Domain.Enums;

namespace HospitalCore.Domain.Entities;

public class User : BaseEntity
{
    public string Cccd { get; private set; } = string.Empty;
    public string FullName { get; private set; } = string.Empty;
    public UserRole Role { get; private set; }
    public Guid HospitalId { get; private set; }
    public string? MaCchn { get; private set; }
    public string? MaChucDanh { get; private set; }
    public string? TenChucDanh { get; private set; }
    public string? PhamViHoatDong { get; private set; }
    public int? TitleTier { get; private set; }
    public DateTimeOffset? LastAssignedAt { get; private set; }
    public bool IsActive { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }

    // Navigation
    public Hospital Hospital { get; private set; } = null!;
    public ICollection<BrainTumorCase> DoctorCases { get; private set; } = new List<BrainTumorCase>();

    protected User() : base() { }

    public User(
        string cccd,
        string fullName,
        UserRole role,
        Guid hospitalId,
        string? maCchn = null,
        bool isActive = true,
        string? maChucDanh = null,
        string? tenChucDanh = null,
        string? phamViHoatDong = null)
        : base()
    {
        Cccd = cccd.Trim();
        FullName = fullName.Trim();
        Role = role;
        HospitalId = hospitalId;
        MaCchn = string.IsNullOrWhiteSpace(maCchn) ? null : maCchn.Trim().ToUpperInvariant();
        MaChucDanh = string.IsNullOrWhiteSpace(maChucDanh) ? null : maChucDanh.Trim().ToUpperInvariant();
        TenChucDanh = string.IsNullOrWhiteSpace(tenChucDanh) ? null : tenChucDanh.Trim();
        PhamViHoatDong = string.IsNullOrWhiteSpace(phamViHoatDong) ? null : phamViHoatDong.Trim();
        TitleTier = ComputeTitleTier(MaChucDanh);
        IsActive = isActive;
        CreatedAt = DateTimeOffset.UtcNow;
        UpdatedAt = DateTimeOffset.UtcNow;
    }

    public static int? ComputeTitleTier(string? maChucDanh)
    {
        if (string.IsNullOrWhiteSpace(maChucDanh)) return null;
        return maChucDanh.Trim().ToUpperInvariant() switch
        {
            "V.08.01.01" => 1,
            "V.08.01.02" => 2,
            "V.08.01.03" => 3,
            "V.08.02.04" => 1,
            "V.08.02.05" => 2,
            "V.08.02.06" => 3,
            "V.08.03.07" => 4,
            // Fallback aliases if hospital mock uses short codes
            "V.08.02.01" => 1,
            "V.08.02.02" => 2,
            "V.08.02.03" => 3,
            _ => null
        };
    }

    public void UpdateProfile(
        string fullName,
        string? maCchn,
        string? maChucDanh = null,
        string? tenChucDanh = null,
        string? phamViHoatDong = null)
    {
        FullName = fullName.Trim();
        MaCchn = string.IsNullOrWhiteSpace(maCchn) ? null : maCchn.Trim().ToUpperInvariant();
        if (!string.IsNullOrWhiteSpace(maChucDanh))
        {
            MaChucDanh = maChucDanh.Trim().ToUpperInvariant();
            TitleTier = ComputeTitleTier(MaChucDanh);
        }
        if (!string.IsNullOrWhiteSpace(tenChucDanh))
        {
            TenChucDanh = tenChucDanh.Trim();
        }
        if (!string.IsNullOrWhiteSpace(phamViHoatDong))
        {
            PhamViHoatDong = phamViHoatDong.Trim();
        }
        UpdatedAt = DateTimeOffset.UtcNow;
    }

    public void UpdateRole(UserRole role)
    {
        Role = role;
        UpdatedAt = DateTimeOffset.UtcNow;
    }

    public void AssignHospital(Guid hospitalId)
    {
        HospitalId = hospitalId;
        UpdatedAt = DateTimeOffset.UtcNow;
    }

    public void SetActive(bool isActive)
    {
        IsActive = isActive;
        UpdatedAt = DateTimeOffset.UtcNow;
    }

    public void RecordReviewAssignment()
    {
        LastAssignedAt = DateTimeOffset.UtcNow;
        UpdatedAt = DateTimeOffset.UtcNow;
    }
}
