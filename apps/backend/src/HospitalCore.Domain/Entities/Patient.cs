using HospitalCore.Domain.Common;

namespace HospitalCore.Domain.Entities;

public class Patient : BaseEntity
{
    public string Cccd { get; private set; } = string.Empty;
    public string FullName { get; private set; } = string.Empty;
    public DateOnly DateOfBirth { get; private set; }
    public string Gender { get; private set; } = string.Empty;
    public string? BhytCode { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }

    // Navigation
    public ICollection<BrainTumorCase> Cases { get; private set; } = new List<BrainTumorCase>();

    protected Patient() : base() { }

    public Patient(string cccd, string fullName, DateOnly dateOfBirth, string gender, string? bhytCode = null)
        : base()
    {
        Cccd = cccd.Trim();
        FullName = fullName.Trim();
        DateOfBirth = dateOfBirth;
        Gender = gender.Trim().ToUpperInvariant();
        BhytCode = string.IsNullOrWhiteSpace(bhytCode) ? null : bhytCode.Trim();
        CreatedAt = DateTimeOffset.UtcNow;
    }

    public void UpdateInfo(string fullName, DateOnly dateOfBirth, string gender, string? bhytCode)
    {
        FullName = fullName.Trim();
        DateOfBirth = dateOfBirth;
        Gender = gender.Trim().ToUpperInvariant();
        BhytCode = string.IsNullOrWhiteSpace(bhytCode) ? null : bhytCode.Trim();
    }
}

