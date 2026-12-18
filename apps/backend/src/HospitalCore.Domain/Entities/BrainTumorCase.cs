using HospitalCore.Domain.Common;
using HospitalCore.Domain.Enums;
using HospitalCore.Domain.Exceptions;

namespace HospitalCore.Domain.Entities;

public class BrainTumorCase : BaseAggregateRoot
{
    public string CaseNumber { get; private set; } = string.Empty;
    public Guid PatientId { get; private set; }
    public Guid DoctorId { get; private set; }
    public Guid HospitalId { get; private set; }
    public CaseStatus Status { get; private set; }
    public string? ClinicalNotes { get; private set; }
    public string? DiagnosticConclusion { get; private set; }
    public string? DoctorSignatureCchn { get; private set; }
    public DateTimeOffset? SignedAt { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }

    // Navigation
    public Patient Patient { get; private set; } = null!;
    public User Doctor { get; private set; } = null!;
    public Hospital Hospital { get; private set; } = null!;
    public MriScan? Scan { get; private set; }

    protected BrainTumorCase() : base() { }

    public BrainTumorCase(string caseNumber, Guid patientId, Guid doctorId, Guid hospitalId, string? clinicalNotes = null)
        : base()
    {
        CaseNumber = caseNumber.Trim();
        PatientId = patientId;
        DoctorId = doctorId;
        HospitalId = hospitalId;
        Status = CaseStatus.DRAFT;
        ClinicalNotes = clinicalNotes?.Trim();
        CreatedAt = DateTimeOffset.UtcNow;
        UpdatedAt = DateTimeOffset.UtcNow;
    }

    public void AttachMriScan(MriScan scan)
    {
        if (Status == CaseStatus.FINALIZED)
        {
            throw new DomainValidationException("Cannot attach MRI scans to a finalized clinical case.");
        }

        Scan = scan;
        Status = CaseStatus.SCAN_UPLOADED;
        UpdatedAt = DateTimeOffset.UtcNow;
    }

    public void MarkInferencePending()
    {
        if (Status == CaseStatus.FINALIZED)
        {
            throw new DomainValidationException("Cannot re-run inference on a finalized clinical case.");
        }

        if (Scan == null && Status != CaseStatus.SCAN_UPLOADED)
        {
            throw new DomainValidationException("Inference can only be triggered after MRI scans are successfully uploaded.");
        }

        Status = CaseStatus.INFERENCE_PENDING;
        UpdatedAt = DateTimeOffset.UtcNow;
    }

    public void MarkReviewed(string? diagnosticConclusion = null)
    {
        if (Status == CaseStatus.FINALIZED)
        {
            throw new DomainValidationException("Case is already finalized.");
        }

        if (!string.IsNullOrWhiteSpace(diagnosticConclusion))
        {
            DiagnosticConclusion = diagnosticConclusion.Trim();
        }
        Status = CaseStatus.REVIEWED;
        UpdatedAt = DateTimeOffset.UtcNow;
    }

    public void FinalizeDiagnosis(string doctorCchn)
    {
        if (Status != CaseStatus.REVIEWED && Status != CaseStatus.SCAN_UPLOADED)
        {
            throw new DomainValidationException("Case must be reviewed before finalization.");
        }

        if (string.IsNullOrWhiteSpace(DiagnosticConclusion))
        {
            throw new DomainValidationException("Cannot finalize case without diagnostic conclusion.");
        }

        DoctorSignatureCchn = doctorCchn.Trim().ToUpperInvariant();
        SignedAt = DateTimeOffset.UtcNow;
        Status = CaseStatus.FINALIZED;
        UpdatedAt = DateTimeOffset.UtcNow;
    }
}

