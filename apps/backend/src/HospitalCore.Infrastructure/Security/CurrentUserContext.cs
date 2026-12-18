using System.Security.Claims;
using HospitalCore.Application.Common.Interfaces.Security;
using Microsoft.AspNetCore.Http;

namespace HospitalCore.Infrastructure.Security;

public class CurrentUserContext : ICurrentUserContext
{
    private readonly IHttpContextAccessor _httpContextAccessor;

    public CurrentUserContext(IHttpContextAccessor httpContextAccessor)
    {
        _httpContextAccessor = httpContextAccessor;
    }

    private ClaimsPrincipal? User => _httpContextAccessor.HttpContext?.User;

    public Guid? UserId
    {
        get
        {
            var val = User?.FindFirstValue(ClaimTypes.NameIdentifier);
            return Guid.TryParse(val, out var id) ? id : null;
        }
    }

    public string? Cccd => User?.FindFirstValue("cccd");

    public string? FullName => User?.FindFirstValue(ClaimTypes.Name);

    public string? Role => User?.FindFirstValue(ClaimTypes.Role);

    public Guid? HospitalId
    {
        get
        {
            var val = User?.FindFirstValue("hospital_id");
            return Guid.TryParse(val, out var id) ? id : null;
        }
    }

    public string? MaCskcb => User?.FindFirstValue("ma_cskcb");

    public string? MaCchn => User?.FindFirstValue("ma_cchn");

    public string? MaChucDanh => User?.FindFirstValue("ma_chuc_danh");

    public string? TenChucDanh => User?.FindFirstValue("ten_chuc_danh");

    public string? PhamViHoatDong => User?.FindFirstValue("pham_vi_hoat_dong");

    public bool IsAuthenticated => User?.Identity?.IsAuthenticated == true;
}

