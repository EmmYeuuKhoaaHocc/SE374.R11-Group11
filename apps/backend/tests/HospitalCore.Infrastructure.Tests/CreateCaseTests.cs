using HospitalCore.Application.Common.Exceptions;
using HospitalCore.Application.Common.Interfaces.External;
using HospitalCore.Application.Common.Interfaces.Repositories;
using HospitalCore.Application.Common.Interfaces.Security;
using HospitalCore.Application.Features.Cases.CreateCase;
using HospitalCore.Domain.Entities;
using Xunit;

namespace HospitalCore.Infrastructure.Tests;

public class CreateCaseTests
{
    private readonly FakeCaseRepository _caseRepo = new();
    private readonly FakePatientRepository _patientRepo = new();
    private readonly FakeMockGovCitizenClient _mockGovClient = new();
    private readonly FakeCurrentUserContext _currentUser = new();
    private readonly FakeUnitOfWork _unitOfWork = new();

    private readonly CreateCaseCommandHandler _handler;

    public CreateCaseTests()
    {
        _handler = new CreateCaseCommandHandler(
            _caseRepo,
            _patientRepo,
            _mockGovClient,
            _currentUser,
            _unitOfWork);
    }

    [Fact]
    public async Task Handle_WhenPatientNotInDb_QueriesC06AndCreatesPatient()
    {
        // Arrange
        const string cccd = "001200012345";
        _mockGovClient.CitizenToReturn = new CitizenVerificationDto
        {
            Cccd = cccd,
            HoVaTen = "NGUYEN VAN AN",
            NgaySinh = "1980-05-15",
            GioiTinh = "Nam",
            SoTheBhyt = "GD4797921500001"
        };

        var command = new CreateCaseCommand(cccd, "Clinical suspicion of glioblastoma");

        // Act
        var result = await _handler.Handle(command, CancellationToken.None);

        // Assert
        Assert.NotNull(result);
        Assert.Equal("NGUYEN VAN AN", result.PatientName);
        Assert.Equal(cccd, result.PatientCccd);
        Assert.StartsWith("NS-", result.CaseNumber);

        var savedPatient = await _patientRepo.GetByCccdAsync(cccd);
        Assert.NotNull(savedPatient);
        Assert.Equal("NGUYEN VAN AN", savedPatient.FullName);

        var savedCase = _caseRepo.SavedCases.FirstOrDefault();
        Assert.NotNull(savedCase);
        Assert.Equal(_currentUser.UserId, savedCase.DoctorId);
        Assert.True(_unitOfWork.Saved);
    }

    [Fact]
    public async Task Handle_WhenPatientExistsInDb_ReusesExistingPatientWithoutCallingC06()
    {
        // Arrange
        const string cccd = "001200012345";
        var existingPatient = new Patient(cccd, "TRAN THI HOA", new DateOnly(1992, 4, 10), "Nữ", "GD4797921500001");
        await _patientRepo.AddAsync(existingPatient);

        var command = new CreateCaseCommand(cccd, "Follow-up scan");

        // Act
        var result = await _handler.Handle(command, CancellationToken.None);

        // Assert
        Assert.Equal("TRAN THI HOA", result.PatientName);
        Assert.Null(_mockGovClient.LastQueriedCccd); // Did not query C06
        Assert.Single(_caseRepo.SavedCases);
    }

    [Fact]
    public async Task Handle_WhenCccdNotFoundInC06_ThrowsNotFoundException()
    {
        // Arrange
        const string cccd = "999999999999";
        _mockGovClient.CitizenToReturn = null;

        var command = new CreateCaseCommand(cccd);

        // Act & Assert
        await Assert.ThrowsAsync<NotFoundException>(() => _handler.Handle(command, CancellationToken.None));
    }

    private sealed class FakePatientRepository : IPatientRepository
    {
        private readonly List<Patient> _patients = new();

        public Task<Patient?> GetByIdAsync(Guid patientId, CancellationToken ct = default)
            => Task.FromResult(_patients.FirstOrDefault(p => p.Id == patientId));

        public Task<Patient?> GetByCccdAsync(string cccd, CancellationToken ct = default)
            => Task.FromResult(_patients.FirstOrDefault(p => p.Cccd == cccd.Trim()));

        public Task AddAsync(Patient patient, CancellationToken ct = default)
        {
            _patients.Add(patient);
            return Task.CompletedTask;
        }

        public Task UpdateAsync(Patient patient, CancellationToken ct = default)
            => Task.CompletedTask;
    }

    private sealed class FakeCaseRepository : ICaseRepository
    {
        public List<BrainTumorCase> SavedCases { get; } = new();

        public Task<BrainTumorCase?> GetByIdAsync(Guid caseId, CancellationToken ct = default)
            => Task.FromResult(SavedCases.FirstOrDefault(c => c.Id == caseId));

        public Task<BrainTumorCase?> GetByIdWithFullTreeAsync(Guid caseId, CancellationToken ct = default)
            => Task.FromResult(SavedCases.FirstOrDefault(c => c.Id == caseId));

        public Task<IReadOnlyList<BrainTumorCase>> GetDoctorCasesAsync(Guid doctorId, int page, int pageSize, CancellationToken ct = default)
            => Task.FromResult<IReadOnlyList<BrainTumorCase>>(SavedCases.Where(c => c.DoctorId == doctorId).ToList());

        public Task AddAsync(BrainTumorCase tumorCase, CancellationToken ct = default)
        {
            SavedCases.Add(tumorCase);
            return Task.CompletedTask;
        }

        public Task UpdateAsync(BrainTumorCase tumorCase, CancellationToken ct = default)
            => Task.CompletedTask;

        public Task AddScanAsync(MriScan scan, CancellationToken ct = default)
            => Task.CompletedTask;

        public Task AddInferenceAsync(AiInference inference, CancellationToken ct = default)
            => Task.CompletedTask;
    }

    private sealed class FakeMockGovCitizenClient : IMockGovCitizenClient
    {
        public CitizenVerificationDto? CitizenToReturn { get; set; }
        public string? LastQueriedCccd { get; private set; }

        public Task<CitizenVerificationDto?> GetCitizenByCccdAsync(string cccd, CancellationToken ct = default)
        {
            LastQueriedCccd = cccd;
            return Task.FromResult(CitizenToReturn);
        }

        public Task<PractitionerVerificationDto?> GetPractitionerByCchnAsync(string cchn, CancellationToken ct = default)
            => Task.FromResult<PractitionerVerificationDto?>(null);

        public Task<IReadOnlyList<PractitionerVerificationDto>> GetPractitionersByFacilityAsync(string maCskcb, CancellationToken ct = default)
            => Task.FromResult<IReadOnlyList<PractitionerVerificationDto>>(Array.Empty<PractitionerVerificationDto>());

        public Task<FacilityVerificationDto?> GetFacilityByCodeAsync(string maBv, CancellationToken ct = default)
            => Task.FromResult<FacilityVerificationDto?>(null);
    }

    private sealed class FakeCurrentUserContext : ICurrentUserContext
    {
        public Guid? UserId { get; set; } = Guid.NewGuid();
        public string? Cccd => "001200099999";
        public string? FullName => "BS. TEST";
        public string? Role => "DOCTOR_USER";
        public Guid? HospitalId { get; set; } = Guid.NewGuid();
        public string? MaCskcb => "79024";
        public string? MaCchn => "CCHN-TEST";
        public string? MaChucDanh => "V.08.01.01";
        public string? TenChucDanh => "Bác sĩ cao cấp (hạng I)";
        public string? PhamViHoatDong => "Chẩn đoán hình ảnh";
        public bool IsAuthenticated => true;
    }

    private sealed class FakeUnitOfWork : IUnitOfWork
    {
        public bool Saved { get; private set; }

        public Task<int> SaveChangesAsync(CancellationToken ct = default)
        {
            Saved = true;
            return Task.FromResult(1);
        }

        public Task BeginTransactionAsync(CancellationToken ct = default) => Task.CompletedTask;
        public Task CommitTransactionAsync(CancellationToken ct = default) => Task.CompletedTask;
        public Task RollbackTransactionAsync(CancellationToken ct = default) => Task.CompletedTask;
    }
}
