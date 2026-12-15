using System.Globalization;
using HospitalCore.Application.Common.Exceptions;
using HospitalCore.Application.Common.Interfaces.External;
using HospitalCore.Application.Common.Interfaces.Repositories;
using HospitalCore.Application.Common.Mediator;

namespace HospitalCore.Application.Features.Cases.GetCaseDetail;

public record GetCaseDetailQuery(Guid CaseId) : IRequest<CaseDetailDto>;

public record AcceptedSubmissionSummaryDto(
    Guid Id,
    string SubmitterName,
    string? SubmitterTitleCode,
    string? Reviewer1Name,
    string? Reviewer2Name,
    string PreprocessStatus,
    DateTimeOffset CreatedAt,
    DateTimeOffset? ApprovedAt);

public record CaseDetailDto(
    Guid Id,
    string CaseNumber,
    string Status,
    string? ClinicalNotes,
    string? DiagnosticConclusion,
    string? DoctorSignatureCchn,
    DateTimeOffset? SignedAt,
    PatientSummaryDto? Patient,
    ScanSummaryDto? Scan,
    AcceptedSubmissionSummaryDto? AcceptedSubmission,
    DateTimeOffset CreatedAt);

public record PatientSummaryDto(Guid Id, string Cccd, string FullName, DateOnly DateOfBirth, string Gender, string? BhytCode);
public record InferenceSummaryDto(
    Guid Id,
    string TaskId,
    string Status,
    string P05MaskPath,
    string P50MaskPath,
    string P95MaskPath,
    string MetricsJson,
    int ExecutionDurationMs,
    DateTimeOffset CreatedAt);

public record ScanSummaryDto(
    Guid Id,
    string FlairPath,
    string T1Path,
    string T1cePath,
    string T2Path,
    string Checksum,
    InferenceSummaryDto? Inference);

public class GetCaseDetailQueryHandler : IRequestHandler<GetCaseDetailQuery, CaseDetailDto>
{
    private readonly ICaseRepository _caseRepository;
    private readonly ISubmittedCaseRepository _submittedCaseRepository;
    private readonly IMockGovCitizenClient _mockGovCitizenClient;
    private readonly IUnitOfWork _unitOfWork;

    public GetCaseDetailQueryHandler(
        ICaseRepository caseRepository,
        ISubmittedCaseRepository submittedCaseRepository,
        IMockGovCitizenClient mockGovCitizenClient,
        IUnitOfWork unitOfWork)
    {
        _caseRepository = caseRepository;
        _submittedCaseRepository = submittedCaseRepository;
        _mockGovCitizenClient = mockGovCitizenClient;
        _unitOfWork = unitOfWork;
    }

    public async Task<CaseDetailDto> Handle(GetCaseDetailQuery request, CancellationToken cancellationToken)
    {
        var c = await _caseRepository.GetByIdWithFullTreeAsync(request.CaseId, cancellationToken);
        if (c == null)
        {
            throw new NotFoundException("BrainTumorCase", request.CaseId);
        }

        // Auto-heal patient demographics from C06 if missing BHYT code or using placeholder name
        if (c.Patient != null && (string.IsNullOrWhiteSpace(c.Patient.BhytCode) || c.Patient.FullName.StartsWith("Bệnh nhân ")))
        {
            var citizen = await _mockGovCitizenClient.GetCitizenByCccdAsync(c.Patient.Cccd, cancellationToken);
            if (citizen != null)
            {
                DateOnly dob = c.Patient.DateOfBirth;
                if (!string.IsNullOrWhiteSpace(citizen.NgaySinh))
                {
                    if (DateOnly.TryParseExact(citizen.NgaySinh.Trim(), ["yyyy-MM-dd", "dd/MM/yyyy", "yyyy/MM/dd"], CultureInfo.InvariantCulture, DateTimeStyles.None, out var parsedDob))
                    {
                        dob = parsedDob;
                    }
                }
                var fullName = !string.IsNullOrWhiteSpace(citizen.HoVaTen) ? citizen.HoVaTen.Trim() : c.Patient.FullName;
                var gender = !string.IsNullOrWhiteSpace(citizen.GioiTinh) ? citizen.GioiTinh.Trim() : c.Patient.Gender;
                c.Patient.UpdateInfo(fullName, dob, gender, citizen.SoTheBhyt ?? c.Patient.BhytCode);
                await _unitOfWork.SaveChangesAsync(cancellationToken);
            }
        }

        PatientSummaryDto? patientDto = c.Patient != null
            ? new PatientSummaryDto(c.Patient.Id, c.Patient.Cccd, c.Patient.FullName, c.Patient.DateOfBirth, c.Patient.Gender, c.Patient.BhytCode)
            : null;

        InferenceSummaryDto? inferenceDto = c.Scan?.Inference != null
            ? new InferenceSummaryDto(
                c.Scan.Inference.Id,
                c.Scan.Inference.TaskId,
                c.Scan.Inference.Status,
                c.Scan.Inference.P05MaskPath,
                c.Scan.Inference.P50MaskPath,
                c.Scan.Inference.P95MaskPath,
                c.Scan.Inference.MetricsJson,
                c.Scan.Inference.ExecutionDurationMs,
                c.Scan.Inference.CreatedAt)
            : null;

        ScanSummaryDto? scanDto = c.Scan != null
            ? new ScanSummaryDto(c.Scan.Id, c.Scan.FlairPath, c.Scan.T1Path, c.Scan.T1cePath, c.Scan.T2Path, c.Scan.FilesChecksumSha256, inferenceDto)
            : null;

        var acceptedSub = await _submittedCaseRepository.GetLatestAcceptedByCaseIdAsync(c.Id, cancellationToken);
        AcceptedSubmissionSummaryDto? acceptedSubDto = acceptedSub != null
            ? new AcceptedSubmissionSummaryDto(
                acceptedSub.Id,
                acceptedSub.Submitter?.FullName ?? string.Empty,
                acceptedSub.Submitter?.MaChucDanh,
                acceptedSub.Reviewer1?.FullName,
                acceptedSub.Reviewer2?.FullName,
                acceptedSub.PreprocessStatus.ToString(),
                acceptedSub.CreatedAt,
                acceptedSub.Reviewer2ReviewedAt)
            : null;

        return new CaseDetailDto(
            c.Id,
            c.CaseNumber,
            c.Status.ToString(),
            c.ClinicalNotes,
            c.DiagnosticConclusion,
            c.DoctorSignatureCchn,
            c.SignedAt,
            patientDto,
            scanDto,
            acceptedSubDto,
            c.CreatedAt);
    }
}

