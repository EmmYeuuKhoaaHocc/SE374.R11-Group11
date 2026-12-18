using HospitalCore.Application.Common.Exceptions;
using HospitalCore.Application.Common.Interfaces.External;
using HospitalCore.Application.Common.Interfaces.Repositories;
using HospitalCore.Application.Common.Interfaces.Security;
using HospitalCore.Application.Features.Auth.Callback;
using HospitalCore.Domain.Entities;
using HospitalCore.Domain.Enums;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace HospitalCore.Infrastructure.Tests;

public class AuthCallbackTests
{
    [Fact]
    public async Task Handle_CitizenWithoutCchn_ThrowsPermissionDeniedException()
    {
        var vneidClient = new FakeVneidAuthClient(new VneidClaimsDto
        {
            Cccd = "001200012345",
            Name = "NGUYEN VAN AN",
            Cchn = null,
            FacilityId = null
        });

        var sessionManager = new FakeSessionManager();
        await sessionManager.SavePkceVerifierAsync("state", "verifier", TimeSpan.FromMinutes(5));

        var handler = new CallbackCommandHandler(
            vneidClient,
            new FakeMockGovCitizenClient(),
            new FakeHospitalRepository(),
            new FakeUserRepository(),
            sessionManager,
            new FakeUnitOfWork(),
            NullLogger<CallbackCommandHandler>.Instance);

        var ex = await Assert.ThrowsAsync<PermissionDeniedException>(() =>
            handler.Handle(new CallbackCommand("auth-code-123", "state"), CancellationToken.None));

        Assert.Equal("NO_CCHN_PERMISSION", ex.Code);
        Assert.Contains("Chứng chỉ hành nghề", ex.Message);
    }

    [Fact]
    public async Task Handle_DesignatedHospitalAdmin_ProvisionsInactiveHospitalAndSyncsPractitioners()
    {
        var vneidClient = new FakeVneidAuthClient(new VneidClaimsDto
        {
            Cccd = "001200088888",
            Name = "BS. LE THI MAI",
            Cchn = "008891/BYT-CCHN",
            FacilityId = "01001",
            MaChucDanh = "V.08.01.01",
            TenChucDanh = "Bác sĩ cao cấp (hạng I)",
            Roles = new[] { "Doctor" }
        });

        var govClient = new FakeMockGovCitizenClient
        {
            FacilityToReturn = new FacilityVerificationDto
            {
                MaBv = "01001",
                TenBv = "Bệnh viện Bạch Mai",
                DiaChi = "78 Giải Phóng, Hà Nội"
            },
            PractitionerToReturn = new PractitionerVerificationDto
            {
                MaCchn = "008891/BYT-CCHN",
                Cccd = "001200088888",
                HoVaTen = "BS. LE THI MAI",
                MaChucDanh = "V.08.01.01",
                TenChucDanh = "Bác sĩ cao cấp (hạng I)",
                PhamViHoatDong = "Chẩn đoán hình ảnh",
                MaCskcbCongTac = "01001",
                TrangThai = "Active"
            }
        };
        govClient.FacilityPractitioners.Add(govClient.PractitionerToReturn);

        var hospitalRepo = new FakeHospitalRepository();
        hospitalRepo.DesignatedAdmins.Add(("01001", "001200088888", "008891/BYT-CCHN"));
        var userRepo = new FakeUserRepository();
        var sessionManager = new FakeSessionManager();
        await sessionManager.SavePkceVerifierAsync("state", "verifier", TimeSpan.FromMinutes(5));
        var unitOfWork = new FakeUnitOfWork();

        var handler = new CallbackCommandHandler(
            vneidClient,
            govClient,
            hospitalRepo,
            userRepo,
            sessionManager,
            unitOfWork,
            NullLogger<CallbackCommandHandler>.Instance);

        var result = await handler.Handle(new CallbackCommand("valid-code", "state"), CancellationToken.None);

        Assert.NotNull(result);
        Assert.Equal("Bệnh viện Bạch Mai", result.HospitalName);
        Assert.Equal("01001", result.MaCskcb);
        Assert.Equal("008891/BYT-CCHN", result.MaCchn);
        Assert.False(result.HospitalIsActive);

        var savedHospital = await hospitalRepo.GetByMaCskcbAsync("01001");
        Assert.NotNull(savedHospital);
        Assert.Equal("Bệnh viện Bạch Mai", savedHospital.Name);

        var savedUser = await userRepo.GetByCccdAsync("001200088888");
        Assert.NotNull(savedUser);
        Assert.Equal("008891/BYT-CCHN", savedUser.MaCchn);
        Assert.Equal(UserRole.HOSPITAL_ADMIN, savedUser.Role);
    }

    private class FakeVneidAuthClient(VneidClaimsDto claims) : IVneidAuthClient
    {
        public string BuildAuthorizationUrl(string state, string codeChallenge, string redirectUri)
            => $"http://localhost:5001/oauth/authorize?state={state}&code_challenge={codeChallenge}";

        public Task<VneidTokenResponse> ExchangeCodeAsync(string code, string redirectUri, string codeVerifier, CancellationToken ct = default)
        {
            return Task.FromResult(new VneidTokenResponse
            {
                AccessToken = "fake-access-token",
                RefreshToken = "fake-refresh-token",
                IdToken = "fake-id-token",
                ExpiresIn = 3600
            });
        }

        public VneidClaimsDto ParseTokenClaims(string token) => claims;
    }

    private class FakeMockGovCitizenClient : IMockGovCitizenClient
    {
        public FacilityVerificationDto? FacilityToReturn { get; set; }
        public PractitionerVerificationDto? PractitionerToReturn { get; set; }
        public List<PractitionerVerificationDto> FacilityPractitioners { get; } = new();

        public Task<CitizenVerificationDto?> GetCitizenByCccdAsync(string cccd, CancellationToken ct = default) =>
            Task.FromResult<CitizenVerificationDto?>(null);

        public Task<PractitionerVerificationDto?> GetPractitionerByCchnAsync(string cchn, CancellationToken ct = default) =>
            Task.FromResult(PractitionerToReturn);

        public Task<IReadOnlyList<PractitionerVerificationDto>> GetPractitionersByFacilityAsync(string maCskcb, CancellationToken ct = default) =>
            Task.FromResult<IReadOnlyList<PractitionerVerificationDto>>(FacilityPractitioners);

        public Task<FacilityVerificationDto?> GetFacilityByCodeAsync(string maBv, CancellationToken ct = default) =>
            Task.FromResult(FacilityToReturn);
    }

    private class FakeHospitalRepository : IHospitalRepository
    {
        private readonly List<Hospital> _hospitals = new();
        public List<(string MaCskcb, string Cccd, string? MaCchn)> DesignatedAdmins { get; } = new();

        public Task<Hospital?> GetByIdAsync(Guid hospitalId, CancellationToken ct = default) =>
            Task.FromResult(_hospitals.FirstOrDefault(h => h.Id == hospitalId));

        public Task<Hospital?> GetByMaCskcbAsync(string maCskcb, CancellationToken ct = default) =>
            Task.FromResult(_hospitals.FirstOrDefault(h => h.MaCskcb == maCskcb));

        public Task<Hospital?> GetTrackedByMaCskcbAsync(string maCskcb, CancellationToken ct = default) =>
            Task.FromResult(_hospitals.FirstOrDefault(h => h.MaCskcb == maCskcb));

        public Task<IReadOnlyList<Hospital>> GetAllAsync(CancellationToken ct = default) =>
            Task.FromResult<IReadOnlyList<Hospital>>(_hospitals);

        public Task<bool> IsHospitalAdminAsync(string maCskcb, string cccd, string? maCchn = null, CancellationToken ct = default) =>
            Task.FromResult(DesignatedAdmins.Any(a => a.MaCskcb == maCskcb && (a.Cccd == cccd || (maCchn != null && a.MaCchn == maCchn))));

        public Task AddAsync(Hospital hospital, CancellationToken ct = default)
        {
            _hospitals.Add(hospital);
            return Task.CompletedTask;
        }

        public Task UpdateAsync(Hospital hospital, CancellationToken ct = default) => Task.CompletedTask;
    }

    private class FakeUserRepository : IUserRepository
    {
        private readonly List<User> _users = new();

        public Task<User?> GetByIdAsync(Guid userId, CancellationToken ct = default) =>
            Task.FromResult(_users.FirstOrDefault(u => u.Id == userId));

        public Task<User?> GetByCccdAsync(string cccd, CancellationToken ct = default) =>
            Task.FromResult(_users.FirstOrDefault(u => u.Cccd == cccd));

        public Task<IReadOnlyList<User>> GetByHospitalIdAsync(Guid hospitalId, CancellationToken ct = default) =>
            Task.FromResult<IReadOnlyList<User>>(_users.Where(u => u.HospitalId == hospitalId).ToList());

        public Task AddAsync(User user, CancellationToken ct = default)
        {
            _users.Add(user);
            return Task.CompletedTask;
        }

        public Task UpdateAsync(User user, CancellationToken ct = default) => Task.CompletedTask;
    }

    private class FakeSessionManager : ISessionManager
    {
        private readonly Dictionary<string, string> _pkce = new();

        public Task<UserSession?> GetSessionAsync(string sessionId, CancellationToken ct = default) =>
            Task.FromResult<UserSession?>(null);

        public Task SaveSessionAsync(UserSession session, TimeSpan lifetime, CancellationToken ct = default) =>
            Task.CompletedTask;

        public Task RemoveSessionAsync(string sessionId, CancellationToken ct = default) =>
            Task.CompletedTask;

        public Task SavePkceVerifierAsync(string state, string codeVerifier, TimeSpan lifetime, CancellationToken ct = default)
        {
            _pkce[state] = codeVerifier;
            return Task.CompletedTask;
        }

        public Task<string?> ConsumePkceVerifierAsync(string state, CancellationToken ct = default)
        {
            if (_pkce.TryGetValue(state, out var verifier))
            {
                _pkce.Remove(state);
                return Task.FromResult<string?>(verifier);
            }
            return Task.FromResult<string?>(null);
        }
    }

    private class FakeUnitOfWork : IUnitOfWork
    {
        public Task<int> SaveChangesAsync(CancellationToken cancellationToken = default) => Task.FromResult(1);
        public Task BeginTransactionAsync(CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task CommitTransactionAsync(CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task RollbackTransactionAsync(CancellationToken cancellationToken = default) => Task.CompletedTask;
    }
}
