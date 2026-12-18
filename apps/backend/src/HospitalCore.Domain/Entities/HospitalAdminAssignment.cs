using HospitalCore.Domain.Common;

namespace HospitalCore.Domain.Entities;

public class HospitalAdminAssignment : BaseEntity
{
    public string MaCskcb { get; private set; } = string.Empty;
    public string Cccd { get; private set; } = string.Empty;
    public string MaCchn { get; private set; } = string.Empty;
    public string? FullName { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }

    protected HospitalAdminAssignment() : base() { }

    public HospitalAdminAssignment(
        Guid id,
        string maCskcb,
        string cccd,
        string maCchn,
        string? fullName = null)
    {
        Id = id;
        MaCskcb = maCskcb.Trim();
        Cccd = cccd.Trim();
        MaCchn = maCchn.Trim().ToUpperInvariant();
        FullName = string.IsNullOrWhiteSpace(fullName) ? null : fullName.Trim();
        CreatedAt = DateTimeOffset.UtcNow;
    }
}
