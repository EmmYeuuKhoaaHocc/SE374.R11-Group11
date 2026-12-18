using HospitalCore.Domain.Common;
using HospitalCore.Domain.Enums;
using HospitalCore.Domain.Exceptions;

namespace HospitalCore.Domain.Entities;

public class SubmittedCase : BaseEntity
{
    public Guid CaseId { get; private set; }
    public Guid SubmitterId { get; private set; }
    public Guid HospitalId { get; private set; }
    public string SegFilePath { get; private set; } = string.Empty;
    public string? SubmitterNote { get; private set; }
    public SubmissionStatus Status { get; private set; }

    public Guid? Reviewer1Id { get; private set; }
    public ReviewerDecisionStatus Reviewer1Status { get; private set; }
    public string? Reviewer1Note { get; private set; }
    public DateTimeOffset? Reviewer1ReviewedAt { get; private set; }

    public Guid? Reviewer2Id { get; private set; }
    public ReviewerDecisionStatus Reviewer2Status { get; private set; }
    public string? Reviewer2Note { get; private set; }
    public DateTimeOffset? Reviewer2ReviewedAt { get; private set; }

    public PreprocessStatus PreprocessStatus { get; private set; }
    public string? NpyImagePath { get; private set; }
    public string? NpySegPath { get; private set; }
    public string? NpyMetaPath { get; private set; }
    public string? FlairFingerprint { get; private set; }
    public string? PreprocessError { get; private set; }
    public Guid? TrainedModelVersionId { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }

    // Navigation
    public BrainTumorCase Case { get; private set; } = null!;
    public User Submitter { get; private set; } = null!;
    public Hospital Hospital { get; private set; } = null!;
    public User? Reviewer1 { get; private set; }
    public User? Reviewer2 { get; private set; }
    public ModelVersion? TrainedModelVersion { get; private set; }

    protected SubmittedCase() : base() { }

    public SubmittedCase(
        Guid caseId,
        Guid submitterId,
        Guid hospitalId,
        string segFilePath,
        Guid reviewer1Id,
        string? submitterNote = null)
        : base()
    {
        if (string.IsNullOrWhiteSpace(segFilePath))
        {
            throw new DomainValidationException("Segmentation file path is required.");
        }

        CaseId = caseId;
        SubmitterId = submitterId;
        HospitalId = hospitalId;
        SegFilePath = segFilePath.Trim();
        SubmitterNote = string.IsNullOrWhiteSpace(submitterNote) ? null : submitterNote.Trim();
        Status = SubmissionStatus.IS_PENDING;

        Reviewer1Id = reviewer1Id;
        Reviewer1Status = ReviewerDecisionStatus.PENDING;

        Reviewer2Id = null;
        Reviewer2Status = ReviewerDecisionStatus.NONE;

        PreprocessStatus = PreprocessStatus.NONE;
        CreatedAt = DateTimeOffset.UtcNow;
        UpdatedAt = DateTimeOffset.UtcNow;
    }

    public void AcceptByReviewer1(Guid reviewer2Id, string? note = null)
    {
        if (Status != SubmissionStatus.IS_PENDING || Reviewer1Status != ReviewerDecisionStatus.PENDING)
        {
            throw new DomainValidationException("Submission is not awaiting Reviewer 1 decision.");
        }

        Reviewer1Status = ReviewerDecisionStatus.ACCEPTED;
        Reviewer1Note = string.IsNullOrWhiteSpace(note) ? null : note.Trim();
        Reviewer1ReviewedAt = DateTimeOffset.UtcNow;

        Reviewer2Id = reviewer2Id;
        Reviewer2Status = ReviewerDecisionStatus.PENDING;
        Status = SubmissionStatus.REVIEWER1_ACCEPTED;
        UpdatedAt = DateTimeOffset.UtcNow;
    }

    public void RejectByReviewer1(string note)
    {
        if (Status != SubmissionStatus.IS_PENDING || Reviewer1Status != ReviewerDecisionStatus.PENDING)
        {
            throw new DomainValidationException("Submission is not awaiting Reviewer 1 decision.");
        }

        if (string.IsNullOrWhiteSpace(note))
        {
            throw new DomainValidationException("Vui lòng nhập ghi chú lý do khi từ chối bản phân vùng.");
        }

        Reviewer1Status = ReviewerDecisionStatus.REJECTED;
        Reviewer1Note = note.Trim();
        Reviewer1ReviewedAt = DateTimeOffset.UtcNow;
        Status = SubmissionStatus.REJECTED;
        UpdatedAt = DateTimeOffset.UtcNow;
    }

    public void AcceptByReviewer2(string? note = null)
    {
        if (Status != SubmissionStatus.REVIEWER1_ACCEPTED || Reviewer2Status != ReviewerDecisionStatus.PENDING)
        {
            throw new DomainValidationException("Submission is not awaiting Reviewer 2 decision.");
        }

        Reviewer2Status = ReviewerDecisionStatus.ACCEPTED;
        Reviewer2Note = string.IsNullOrWhiteSpace(note) ? null : note.Trim();
        Reviewer2ReviewedAt = DateTimeOffset.UtcNow;
        Status = SubmissionStatus.ACCEPTED;
        PreprocessStatus = PreprocessStatus.QUEUED;
        UpdatedAt = DateTimeOffset.UtcNow;
    }

    public void RejectByReviewer2(string note)
    {
        if (Status != SubmissionStatus.REVIEWER1_ACCEPTED || Reviewer2Status != ReviewerDecisionStatus.PENDING)
        {
            throw new DomainValidationException("Submission is not awaiting Reviewer 2 decision.");
        }

        if (string.IsNullOrWhiteSpace(note))
        {
            throw new DomainValidationException("Vui lòng nhập ghi chú lý do khi từ chối bản phân vùng.");
        }

        Reviewer2Status = ReviewerDecisionStatus.REJECTED;
        Reviewer2Note = note.Trim();
        Reviewer2ReviewedAt = DateTimeOffset.UtcNow;
        Status = SubmissionStatus.REJECTED;
        UpdatedAt = DateTimeOffset.UtcNow;
    }

    public void MarkPreprocessed(string imagePath, string segPath, string metaPath, string? fingerprint)
    {
        PreprocessStatus = PreprocessStatus.PREPROCESSED_NPY;
        NpyImagePath = imagePath.Trim();
        NpySegPath = segPath.Trim();
        NpyMetaPath = metaPath.Trim();
        FlairFingerprint = string.IsNullOrWhiteSpace(fingerprint) ? null : fingerprint.Trim();
        PreprocessError = null;
        UpdatedAt = DateTimeOffset.UtcNow;
    }

    public void MarkPreprocessFailed(string error)
    {
        PreprocessStatus = PreprocessStatus.FAILED;
        PreprocessError = string.IsNullOrWhiteSpace(error) ? "Preprocessing failed" : error.Trim();
        UpdatedAt = DateTimeOffset.UtcNow;
    }

    public void MarkTrained(Guid modelVersionId)
    {
        TrainedModelVersionId = modelVersionId;
        UpdatedAt = DateTimeOffset.UtcNow;
    }
}
