namespace HospitalCore.Application.Common.Interfaces.Security;

public interface ICurrentUserContext
{
    Guid? UserId { get; }
    string? Cccd { get; }
    string? FullName { get; }
    string? Role { get; }
    Guid? HospitalId { get; }
    string? MaCskcb { get; }
    string? MaCchn { get; }
    string? MaChucDanh { get; }
    string? TenChucDanh { get; }
    string? PhamViHoatDong { get; }
    bool IsAuthenticated { get; }
}

