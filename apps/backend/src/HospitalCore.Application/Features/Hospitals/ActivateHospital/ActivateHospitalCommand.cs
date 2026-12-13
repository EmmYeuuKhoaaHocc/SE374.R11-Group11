using HospitalCore.Application.Common.Exceptions;
using HospitalCore.Application.Common.Interfaces.External;
using HospitalCore.Application.Common.Interfaces.Repositories;
using HospitalCore.Application.Common.Interfaces.Security;
using HospitalCore.Application.Common.Mediator;
using HospitalCore.Domain.Enums;

namespace HospitalCore.Application.Features.Hospitals.ActivateHospital;

public record ActivateHospitalCommand : IRequest<ActivateHospitalResultDto>;

public record ActivateHospitalResultDto(
    Guid HospitalId,
    string MaCskcb,
    string Name,
    bool IsActive,
    int ActivatedDoctorsCount,
    int TotalDoctorsCount);

public class ActivateHospitalCommandHandler : IRequestHandler<ActivateHospitalCommand, ActivateHospitalResultDto>
{
    private readonly ICurrentUserContext _currentUser;
    private readonly IHospitalRepository _hospitalRepository;
    private readonly IUserRepository _userRepository;
    private readonly IMockGovCitizenClient _mockGovClient;
    private readonly IUnitOfWork _unitOfWork;

    public ActivateHospitalCommandHandler(
        ICurrentUserContext currentUser,
        IHospitalRepository hospitalRepository,
        IUserRepository userRepository,
        IMockGovCitizenClient mockGovClient,
        IUnitOfWork unitOfWork)
    {
        _currentUser = currentUser;
        _hospitalRepository = hospitalRepository;
        _userRepository = userRepository;
        _mockGovClient = mockGovClient;
        _unitOfWork = unitOfWork;
    }

    public async Task<ActivateHospitalResultDto> Handle(
        ActivateHospitalCommand request,
        CancellationToken cancellationToken)
    {
        if (!_currentUser.IsAuthenticated || _currentUser.MaCskcb == null)
        {
            throw new PermissionDeniedException("Người dùng chưa đăng nhập.", "UNAUTHORIZED");
        }

        if (!string.Equals(_currentUser.Role, UserRole.HOSPITAL_ADMIN.ToString(), StringComparison.Ordinal))
        {
            throw new PermissionDeniedException(
                "Chỉ bác sĩ quản trị bệnh viện mới có quyền kích hoạt bệnh viện.",
                "FORBIDDEN_HOSPITAL_ADMIN");
        }

        var hospital = await _hospitalRepository.GetTrackedByMaCskcbAsync(_currentUser.MaCskcb, cancellationToken)
            ?? throw new NotFoundException($"Không tìm thấy bệnh viện mã '{_currentUser.MaCskcb}'.");

        hospital.UpdateStatus(true);
        await _hospitalRepository.UpdateAsync(hospital, cancellationToken);

        var practitioners = await _mockGovClient.GetPractitionersByFacilityAsync(hospital.MaCskcb, cancellationToken);
        var (syncedCount, activatedCount) = await HospitalPractitionerSyncHelper.SyncPractitionersAsync(
            hospital,
            practitioners,
            _userRepository,
            _currentUser.Cccd,
            activateEligibleUsers: true,
            cancellationToken);

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        var totalUsers = await _userRepository.GetByHospitalIdAsync(hospital.Id, cancellationToken);
        return new ActivateHospitalResultDto(
            hospital.Id,
            hospital.MaCskcb,
            hospital.Name,
            hospital.IsActive,
            activatedCount,
            Math.Max(syncedCount, totalUsers.Count));
    }
}
