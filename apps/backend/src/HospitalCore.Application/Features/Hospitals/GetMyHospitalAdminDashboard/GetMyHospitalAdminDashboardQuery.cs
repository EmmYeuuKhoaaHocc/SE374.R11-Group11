using HospitalCore.Application.Common.Exceptions;
using HospitalCore.Application.Common.Interfaces.External;
using HospitalCore.Application.Common.Interfaces.Repositories;
using HospitalCore.Application.Common.Interfaces.Security;
using HospitalCore.Application.Common.Mediator;
using HospitalCore.Domain.Enums;

namespace HospitalCore.Application.Features.Hospitals.GetMyHospitalAdminDashboard;

public record GetMyHospitalAdminDashboardQuery : IRequest<HospitalAdminDashboardDto>;

public record HospitalPractitionerDto(
    Guid Id,
    string Cccd,
    string FullName,
    string? MaCchn,
    string? MaChucDanh,
    string? TenChucDanh,
    string? PhamViHoatDong,
    string Role,
    bool IsActive,
    string BytStatus);

public record HospitalAdminDashboardDto(
    Guid HospitalId,
    string MaCskcb,
    string Name,
    string Address,
    bool IsActive,
    int TotalDoctors,
    int ActiveDoctors,
    int PendingDoctors,
    IReadOnlyList<HospitalPractitionerDto> Doctors);

public class GetMyHospitalAdminDashboardQueryHandler
    : IRequestHandler<GetMyHospitalAdminDashboardQuery, HospitalAdminDashboardDto>
{
    private readonly ICurrentUserContext _currentUser;
    private readonly IHospitalRepository _hospitalRepository;
    private readonly IUserRepository _userRepository;
    private readonly IMockGovCitizenClient _mockGovClient;

    public GetMyHospitalAdminDashboardQueryHandler(
        ICurrentUserContext currentUser,
        IHospitalRepository hospitalRepository,
        IUserRepository userRepository,
        IMockGovCitizenClient mockGovClient)
    {
        _currentUser = currentUser;
        _hospitalRepository = hospitalRepository;
        _userRepository = userRepository;
        _mockGovClient = mockGovClient;
    }

    public async Task<HospitalAdminDashboardDto> Handle(
        GetMyHospitalAdminDashboardQuery request,
        CancellationToken cancellationToken)
    {
        if (!_currentUser.IsAuthenticated || _currentUser.HospitalId == null)
        {
            throw new PermissionDeniedException("Người dùng chưa đăng nhập.", "UNAUTHORIZED");
        }

        if (!string.Equals(_currentUser.Role, UserRole.HOSPITAL_ADMIN.ToString(), StringComparison.Ordinal))
        {
            throw new PermissionDeniedException(
                "Chỉ bác sĩ quản trị bệnh viện mới có quyền truy cập trang quản trị cơ sở y tế.",
                "FORBIDDEN_HOSPITAL_ADMIN");
        }

        var hospital = await _hospitalRepository.GetByIdAsync(_currentUser.HospitalId.Value, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy bệnh viện của quản trị viên.");

        var users = await _userRepository.GetByHospitalIdAsync(hospital.Id, cancellationToken);
        var bytPractitioners = await _mockGovClient.GetPractitionersByFacilityAsync(hospital.MaCskcb, cancellationToken);
        var bytStatusMap = bytPractitioners
            .Where(p => !string.IsNullOrWhiteSpace(p.Cccd))
            .ToDictionary(p => p.Cccd!.Trim(), p => p.TrangThai, StringComparer.OrdinalIgnoreCase);

        var doctors = users
            .OrderBy(u => u.Role == UserRole.HOSPITAL_ADMIN ? 0 : 1)
            .ThenBy(u => u.MaChucDanh ?? "Z")
            .ThenBy(u => u.FullName)
            .Select(u => new HospitalPractitionerDto(
                u.Id,
                u.Cccd,
                u.FullName,
                u.MaCchn,
                u.MaChucDanh,
                u.TenChucDanh,
                u.PhamViHoatDong,
                u.Role.ToString(),
                u.IsActive,
                bytStatusMap.TryGetValue(u.Cccd, out var status) ? status : "Active"))
            .ToList();

        var activeDoctors = doctors.Count(d => d.IsActive);
        var pendingDoctors = doctors.Count(d => !d.IsActive);

        return new HospitalAdminDashboardDto(
            hospital.Id,
            hospital.MaCskcb,
            hospital.Name,
            hospital.Address,
            hospital.IsActive,
            doctors.Count,
            activeDoctors,
            pendingDoctors,
            doctors);
    }
}
