using System.Globalization;
using FluentValidation;
using HospitalCore.Application.Common.Exceptions;
using HospitalCore.Application.Common.Interfaces.External;
using HospitalCore.Application.Common.Interfaces.Repositories;
using HospitalCore.Application.Common.Interfaces.Security;
using HospitalCore.Application.Common.Mediator;
using HospitalCore.Domain.Entities;

namespace HospitalCore.Application.Features.Cases.CreateCase;

public record CreateCaseCommand(
    string PatientCccd,
    string? ClinicalNotes = null,
    string? CaseNumber = null) : IRequest<CreateCaseResultDto>;

public record CreateCaseResultDto(
    Guid CaseId,
    string CaseNumber,
    string PatientName,
    string PatientCccd);

public class CreateCaseCommandValidator : AbstractValidator<CreateCaseCommand>
{
    public CreateCaseCommandValidator()
    {
        RuleFor(x => x.PatientCccd)
            .NotEmpty()
            .WithMessage("Số CCCD bệnh nhân là bắt buộc.")
            .Matches(@"^\d{12}$")
            .WithMessage("Số CCCD phải gồm đúng 12 chữ số.");

        RuleFor(x => x.CaseNumber)
            .MaximumLength(50)
            .When(x => !string.IsNullOrEmpty(x.CaseNumber));
    }
}

public class CreateCaseCommandHandler : IRequestHandler<CreateCaseCommand, CreateCaseResultDto>
{
    private readonly ICaseRepository _caseRepository;
    private readonly IPatientRepository _patientRepository;
    private readonly IMockGovCitizenClient _mockGovCitizenClient;
    private readonly ICurrentUserContext _currentUserContext;
    private readonly IUnitOfWork _unitOfWork;

    public CreateCaseCommandHandler(
        ICaseRepository caseRepository,
        IPatientRepository patientRepository,
        IMockGovCitizenClient mockGovCitizenClient,
        ICurrentUserContext currentUserContext,
        IUnitOfWork unitOfWork)
    {
        _caseRepository = caseRepository;
        _patientRepository = patientRepository;
        _mockGovCitizenClient = mockGovCitizenClient;
        _currentUserContext = currentUserContext;
        _unitOfWork = unitOfWork;
    }

    public async Task<CreateCaseResultDto> Handle(CreateCaseCommand request, CancellationToken cancellationToken)
    {
        var doctorId = _currentUserContext.UserId ?? throw new InvalidOperationException("Doctor is not authenticated.");
        var hospitalId = _currentUserContext.HospitalId ?? throw new InvalidOperationException("Doctor is not associated with an active hospital.");

        var normalizedCccd = request.PatientCccd.Trim();

        // 1. Resolve Patient (Internal DB or Mock VNeID C06 National Database)
        var patient = await _patientRepository.GetByCccdAsync(normalizedCccd, cancellationToken);
        if (patient == null)
        {
            var citizen = await _mockGovCitizenClient.GetCitizenByCccdAsync(normalizedCccd, cancellationToken);
            if (citizen == null)
            {
                throw new NotFoundException($"Không tìm thấy công dân có số CCCD '{normalizedCccd}' trong Cơ sở Dữ liệu Quốc gia về Dân cư (C06).");
            }

            // Parse Date of Birth
            DateOnly dob = new DateOnly(1980, 1, 1);
            if (!string.IsNullOrWhiteSpace(citizen.NgaySinh))
            {
                if (DateOnly.TryParseExact(citizen.NgaySinh.Trim(), ["yyyy-MM-dd", "dd/MM/yyyy", "yyyy/MM/dd"], CultureInfo.InvariantCulture, DateTimeStyles.None, out var parsedDob))
                {
                    dob = parsedDob;
                }
                else if (DateOnly.TryParse(citizen.NgaySinh.Trim(), out var fallbackDob))
                {
                    dob = fallbackDob;
                }
            }

            var fullName = string.IsNullOrWhiteSpace(citizen.HoVaTen) ? $"Bệnh nhân {normalizedCccd}" : citizen.HoVaTen.Trim();
            var gender = string.IsNullOrWhiteSpace(citizen.GioiTinh) ? "OTHER" : citizen.GioiTinh.Trim();

            patient = new Patient(
                normalizedCccd,
                fullName,
                dob,
                gender,
                citizen.SoTheBhyt);

            await _patientRepository.AddAsync(patient, cancellationToken);
        }
        else if (string.IsNullOrWhiteSpace(patient.BhytCode) || patient.FullName.StartsWith("Bệnh nhân "))
        {
            var citizen = await _mockGovCitizenClient.GetCitizenByCccdAsync(normalizedCccd, cancellationToken);
            if (citizen != null)
            {
                DateOnly dob = patient.DateOfBirth;
                if (!string.IsNullOrWhiteSpace(citizen.NgaySinh))
                {
                    if (DateOnly.TryParseExact(citizen.NgaySinh.Trim(), ["yyyy-MM-dd", "dd/MM/yyyy", "yyyy/MM/dd"], CultureInfo.InvariantCulture, DateTimeStyles.None, out var parsedDob))
                    {
                        dob = parsedDob;
                    }
                    else if (DateOnly.TryParse(citizen.NgaySinh.Trim(), out var fallbackDob))
                    {
                        dob = fallbackDob;
                    }
                }
                var fullName = !string.IsNullOrWhiteSpace(citizen.HoVaTen) ? citizen.HoVaTen.Trim() : patient.FullName;
                var gender = !string.IsNullOrWhiteSpace(citizen.GioiTinh) ? citizen.GioiTinh.Trim() : patient.Gender;
                patient.UpdateInfo(fullName, dob, gender, citizen.SoTheBhyt ?? patient.BhytCode);
            }
        }

        // 2. Generate or format CaseNumber (NS-yyyyMMdd-XXXX)
        var caseNumber = !string.IsNullOrWhiteSpace(request.CaseNumber)
            ? request.CaseNumber.Trim()
            : $"NS-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid():N}"[..18].ToUpperInvariant();

        // 3. Create BrainTumorCase Aggregate
        var brainTumorCase = new BrainTumorCase(
            caseNumber,
            patient.Id,
            doctorId,
            hospitalId,
            request.ClinicalNotes);

        await _caseRepository.AddAsync(brainTumorCase, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return new CreateCaseResultDto(
            brainTumorCase.Id,
            brainTumorCase.CaseNumber,
            patient.FullName,
            patient.Cccd);
    }
}
