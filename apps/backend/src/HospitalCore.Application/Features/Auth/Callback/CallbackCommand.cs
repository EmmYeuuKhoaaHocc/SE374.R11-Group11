using HospitalCore.Application.Common.Exceptions;
using HospitalCore.Application.Common.Interfaces.External;
using HospitalCore.Application.Common.Interfaces.Repositories;
using HospitalCore.Application.Common.Interfaces.Security;
using HospitalCore.Application.Common.Mediator;
using HospitalCore.Application.Features.Hospitals;
using HospitalCore.Domain.Entities;
using HospitalCore.Domain.Enums;
using Microsoft.Extensions.Logging;

namespace HospitalCore.Application.Features.Auth.Callback;

public record CallbackCommand(string Code, string? State, string? RedirectUri = null) : IRequest<SessionResultDto>;

public record SessionResultDto(
    string SessionId,
    Guid UserId,
    string FullName,
    string Role,
    string MaCskcb,
    string HospitalName,
    bool HospitalIsActive,
    string? MaCchn,
    string? MaChucDanh,
    string? TenChucDanh,
    string? PhamViHoatDong);

public class CallbackCommandHandler : IRequestHandler<CallbackCommand, SessionResultDto>
{
    private readonly IVneidAuthClient _vneidAuthClient;
    private readonly IMockGovCitizenClient _mockGovClient;
    private readonly IHospitalRepository _hospitalRepository;
    private readonly IUserRepository _userRepository;
    private readonly ISessionManager _sessionManager;
    private readonly IUnitOfWork _unitOfWork;
    private readonly ILogger<CallbackCommandHandler> _logger;

    public CallbackCommandHandler(
        IVneidAuthClient vneidAuthClient,
        IMockGovCitizenClient mockGovClient,
        IHospitalRepository hospitalRepository,
        IUserRepository userRepository,
        ISessionManager sessionManager,
        IUnitOfWork unitOfWork,
        ILogger<CallbackCommandHandler> logger)
    {
        _vneidAuthClient = vneidAuthClient;
        _mockGovClient = mockGovClient;
        _hospitalRepository = hospitalRepository;
        _userRepository = userRepository;
        _sessionManager = sessionManager;
        _unitOfWork = unitOfWork;
        _logger = logger;
    }

    public async Task<SessionResultDto> Handle(CallbackCommand request, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(request.Code))
        {
            throw new ApplicationValidationException("Code", "Authorization code must be provided.");
        }

        // 1. Verify OAuth state & consume one-time PKCE code_verifier
        if (string.IsNullOrWhiteSpace(request.State))
        {
            throw new ApplicationValidationException("State", "Thiếu tham số state OAuth.");
        }

        var codeVerifier = await _sessionManager.ConsumePkceVerifierAsync(request.State, cancellationToken);
        if (string.IsNullOrWhiteSpace(codeVerifier))
        {
            throw new ApplicationValidationException(
                "State",
                "Phiên đăng nhập VNeID không hợp lệ hoặc đã hết hạn (PKCE code_verifier không tồn tại). Vui lòng thử đăng nhập lại.");
        }

        // 2. Back-channel exchange with Mock VNeID OIDC endpoint using frontend callback URI + PKCE verifier
        var redirectUri = string.IsNullOrWhiteSpace(request.RedirectUri)
            ? "http://localhost:3000/auth/callback"
            : request.RedirectUri;

        _logger.LogInformation("Exchanging OAuth code with Mock VNeID using redirectUri='{RedirectUri}'", redirectUri);

        var tokenResponse = await _vneidAuthClient.ExchangeCodeAsync(
            request.Code,
            redirectUri,
            codeVerifier,
            cancellationToken);

        // 2. Parse token claims
        var claims = _vneidAuthClient.ParseTokenClaims(tokenResponse.AccessToken);

        // 3. Strict CCHN Gating: Only licensed practitioners are allowed
        if (string.IsNullOrWhiteSpace(claims.Cchn))
        {
            _logger.LogWarning("Denying login for CCCD '{Cccd}': Citizen does not possess a valid CCHN", claims.Cccd);
            throw new PermissionDeniedException(
                "Tài khoản công dân không có Chứng chỉ hành nghề y tế (CCHN). Cổng thông tin lâm sàng chỉ dành riêng cho bác sĩ và chuyên gia y tế được cấp phép.",
                "NO_CCHN_PERMISSION");
        }

        // Verify practitioner metadata (including title code & active status) from BYT database
        var bytPractitioner = await _mockGovClient.GetPractitionerByCchnAsync(claims.Cchn, cancellationToken);
        var facilityCode = !string.IsNullOrWhiteSpace(bytPractitioner?.MaCskcbCongTac)
            ? bytPractitioner.MaCskcbCongTac
            : (claims.FacilityId ?? string.Empty);

        if (string.IsNullOrWhiteSpace(facilityCode))
        {
            throw new PermissionDeniedException(
                "Không xác định được mã cơ sở khám chữa bệnh công tác (CSKCB) của bác sĩ.",
                "MISSING_FACILITY");
        }

        var maChucDanh = bytPractitioner?.MaChucDanh ?? claims.MaChucDanh;
        var tenChucDanh = bytPractitioner?.TenChucDanh ?? claims.TenChucDanh;
        var phamViHoatDong = bytPractitioner?.PhamViHoatDong ?? claims.ScopeOfPractice;
        var bytStatus = bytPractitioner?.TrangThai ?? "Active";

        if (!string.Equals(bytStatus, "Active", StringComparison.OrdinalIgnoreCase))
        {
            _logger.LogWarning("Denying login for CCCD '{Cccd}' (CCHN '{Cchn}'): BYT status is '{Status}'", claims.Cccd, claims.Cchn, bytStatus);
            throw new PermissionDeniedException(
                $"Chứng chỉ hành nghề ({claims.Cchn}) hiện đang ở trạng thái '{bytStatus}' trên hệ thống Bộ Y tế và không thể đăng nhập.",
                "CCHN_NOT_ACTIVE");
        }

        // 4. Determine whether this practitioner is the hardcoded Hospital Admin for this facility
        var isDesignatedAdmin = await _hospitalRepository.IsHospitalAdminAsync(
            facilityCode,
            claims.Cccd,
            claims.Cchn,
            cancellationToken);

        Hospital? hospital;
        User? user;

        if (isDesignatedAdmin)
        {
            // Designated Hospital Admin login:
            // Provision hospital in inactive state (if missing), sync all practitioners of this hospital from BYT,
            // and let the admin review & explicitly activate the hospital from the portal.
            hospital = await _hospitalRepository.GetTrackedByMaCskcbAsync(facilityCode, cancellationToken);
            if (hospital == null)
            {
                var facilityInfo = await _mockGovClient.GetFacilityByCodeAsync(facilityCode, cancellationToken);
                if (facilityInfo == null || string.IsNullOrWhiteSpace(facilityInfo.TenBv))
                {
                    throw new PermissionDeniedException(
                        $"Không tìm thấy thông tin cơ sở y tế mã '{facilityCode}' trên CSDL Bộ Y tế.",
                        "FACILITY_NOT_FOUND");
                }

                hospital = new Hospital(
                    maCskcb: facilityInfo.MaBv,
                    name: facilityInfo.TenBv,
                    address: string.IsNullOrWhiteSpace(facilityInfo.DiaChi) ? "Việt Nam" : facilityInfo.DiaChi,
                    isActive: false);

                await _hospitalRepository.AddAsync(hospital, cancellationToken);
                await _unitOfWork.SaveChangesAsync(cancellationToken);
                _logger.LogInformation(
                    "Provisioned hospital '{HospitalName}' ({MaCskcb}) with IsActive=false pending admin activation.",
                    hospital.Name,
                    hospital.MaCskcb);
            }

            var facilityPractitioners = await _mockGovClient.GetPractitionersByFacilityAsync(facilityCode, cancellationToken);
            await HospitalPractitionerSyncHelper.SyncPractitionersAsync(
                hospital,
                facilityPractitioners,
                _userRepository,
                claims.Cccd,
                activateEligibleUsers: hospital.IsActive,
                cancellationToken);

            await _unitOfWork.SaveChangesAsync(cancellationToken);

            user = await _userRepository.GetByCccdAsync(claims.Cccd, cancellationToken)
                ?? throw new InvalidOperationException("Failed to provision Hospital Admin account.");
        }
        else
        {
            // Regular doctor login: DO NOT auto-create hospital or doctor accounts.
            // Both the hospital and the doctor's account must already be provisioned and activated by the Hospital Admin.
            hospital = await _hospitalRepository.GetByMaCskcbAsync(facilityCode, cancellationToken);
            if (hospital == null)
            {
                throw new PermissionDeniedException(
                    $"Bệnh viện (mã {facilityCode}) chưa được quản trị viên thiết lập và kích hoạt trên hệ thống NeuroScan.",
                    "HOSPITAL_NOT_ACTIVE");
            }

            user = await _userRepository.GetByCccdAsync(claims.Cccd, cancellationToken);
            if (user == null || !user.IsActive || !hospital.IsActive)
            {
                _logger.LogWarning(
                    "Denying login for doctor CCCD '{Cccd}' at facility '{MaCskcb}': HospitalIsActive={HospitalActive}, UserExists={UserExists}, UserIsActive={UserActive}",
                    claims.Cccd,
                    facilityCode,
                    hospital.IsActive,
                    user != null,
                    user?.IsActive ?? false);
                throw new PermissionDeniedException(
                    "Tài khoản bác sĩ chưa được kích hoạt. Vui lòng chờ quản trị viên bệnh viện đăng nhập và kích hoạt bệnh viện trước khi sử dụng.",
                    "ACCOUNT_NOT_ACTIVE");
            }

            user.UpdateProfile(claims.Name, claims.Cchn, maChucDanh, tenChucDanh, phamViHoatDong);
            await _userRepository.UpdateAsync(user, cancellationToken);
            await _unitOfWork.SaveChangesAsync(cancellationToken);
        }

        // 5. Generate server-side session
        var sessionId = Guid.NewGuid().ToString("N");

        var userSession = new UserSession
        {
            SessionId = sessionId,
            UserId = user.Id,
            Cccd = claims.Cccd,
            FullName = user.FullName,
            Role = user.Role.ToString(),
            HospitalId = hospital.Id,
            MaCskcb = hospital.MaCskcb,
            HospitalName = hospital.Name,
            MaCchn = user.MaCchn,
            MaChucDanh = user.MaChucDanh ?? maChucDanh,
            TenChucDanh = user.TenChucDanh ?? tenChucDanh,
            PhamViHoatDong = user.PhamViHoatDong ?? phamViHoatDong,
            AccessToken = tokenResponse.AccessToken,
            RefreshToken = tokenResponse.RefreshToken,
            IdToken = tokenResponse.IdToken,
            ExpiresAt = DateTimeOffset.UtcNow.AddHours(8)
        };

        // 6. Store session in secure server-side vault (Redis / MemoryCache)
        await _sessionManager.SaveSessionAsync(userSession, TimeSpan.FromHours(8), cancellationToken);

        return new SessionResultDto(
            sessionId,
            user.Id,
            user.FullName,
            user.Role.ToString(),
            hospital.MaCskcb,
            hospital.Name,
            hospital.IsActive,
            user.MaCchn,
            userSession.MaChucDanh,
            userSession.TenChucDanh,
            userSession.PhamViHoatDong);
    }
}
