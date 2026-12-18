using HospitalCore.Application.Common.Exceptions;
using HospitalCore.Application.Common.Interfaces.Repositories;
using HospitalCore.Application.Common.Interfaces.Security;
using HospitalCore.Application.Common.Mediator;

namespace HospitalCore.Application.Features.Auth.GetCurrentUser;

public record GetCurrentUserQuery : IRequest<CurrentUserDto>;

public record CurrentUserDto(
    Guid UserId,
    string Cccd,
    string FullName,
    string Role,
    Guid HospitalId,
    string? MaCskcb,
    string? HospitalName,
    bool HospitalIsActive,
    string? MaCchn,
    string? MaChucDanh,
    string? TenChucDanh,
    string? PhamViHoatDong);

public class GetCurrentUserQueryHandler : IRequestHandler<GetCurrentUserQuery, CurrentUserDto>
{
    private readonly ICurrentUserContext _currentUserContext;
    private readonly IHospitalRepository _hospitalRepository;

    public GetCurrentUserQueryHandler(
        ICurrentUserContext currentUserContext,
        IHospitalRepository hospitalRepository)
    {
        _currentUserContext = currentUserContext;
        _hospitalRepository = hospitalRepository;
    }

    public async Task<CurrentUserDto> Handle(GetCurrentUserQuery request, CancellationToken cancellationToken)
    {
        if (!_currentUserContext.IsAuthenticated || _currentUserContext.UserId == null)
        {
            throw new ApplicationValidationException("Auth", "User is not authenticated.");
        }

        string? hospitalName = null;
        var hospitalIsActive = false;

        if (_currentUserContext.HospitalId.HasValue && _currentUserContext.HospitalId.Value != Guid.Empty)
        {
            var hospital = await _hospitalRepository.GetByIdAsync(_currentUserContext.HospitalId.Value, cancellationToken);
            if (hospital != null)
            {
                hospitalName = hospital.Name;
                hospitalIsActive = hospital.IsActive;
            }
        }

        return new CurrentUserDto(
            _currentUserContext.UserId.Value,
            _currentUserContext.Cccd ?? string.Empty,
            _currentUserContext.FullName ?? string.Empty,
            _currentUserContext.Role ?? string.Empty,
            _currentUserContext.HospitalId ?? Guid.Empty,
            _currentUserContext.MaCskcb,
            hospitalName,
            hospitalIsActive,
            _currentUserContext.MaCchn,
            _currentUserContext.MaChucDanh,
            _currentUserContext.TenChucDanh,
            _currentUserContext.PhamViHoatDong);
    }
}
