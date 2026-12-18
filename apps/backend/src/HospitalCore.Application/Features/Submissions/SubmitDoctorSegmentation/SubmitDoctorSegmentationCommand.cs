using HospitalCore.Application.Common.Exceptions;
using HospitalCore.Application.Common.Interfaces.Repositories;
using HospitalCore.Application.Common.Interfaces.Security;
using HospitalCore.Application.Common.Interfaces.Storage;
using HospitalCore.Application.Common.Mediator;
using HospitalCore.Domain.Entities;
using HospitalCore.Domain.Enums;
using HospitalCore.Domain.Exceptions;

namespace HospitalCore.Application.Features.Submissions.SubmitDoctorSegmentation;

public record SubmitDoctorSegmentationResult(
    Guid SubmissionId,
    Guid CaseId,
    string Status,
    Guid Reviewer1Id,
    string Reviewer1Name,
    string? Reviewer1TitleCode,
    DateTimeOffset CreatedAt);

public record SubmitDoctorSegmentationCommand(
    Guid CaseId,
    Stream SegFileStream,
    string SegFileName,
    string? SubmitterNote = null) : IRequest<SubmitDoctorSegmentationResult>;

public class SubmitDoctorSegmentationCommandHandler
    : IRequestHandler<SubmitDoctorSegmentationCommand, SubmitDoctorSegmentationResult>
{
    private readonly ICaseRepository _caseRepository;
    private readonly IUserRepository _userRepository;
    private readonly ISubmittedCaseRepository _submittedCaseRepository;
    private readonly IReviewerSelectionService _reviewerSelectionService;
    private readonly IStorageService _storageService;
    private readonly ICurrentUserContext _currentUser;
    private readonly IUnitOfWork _unitOfWork;

    public SubmitDoctorSegmentationCommandHandler(
        ICaseRepository caseRepository,
        IUserRepository userRepository,
        ISubmittedCaseRepository submittedCaseRepository,
        IReviewerSelectionService reviewerSelectionService,
        IStorageService storageService,
        ICurrentUserContext currentUser,
        IUnitOfWork unitOfWork)
    {
        _caseRepository = caseRepository;
        _userRepository = userRepository;
        _submittedCaseRepository = submittedCaseRepository;
        _reviewerSelectionService = reviewerSelectionService;
        _storageService = storageService;
        _currentUser = currentUser;
        _unitOfWork = unitOfWork;
    }

    public async Task<SubmitDoctorSegmentationResult> Handle(
        SubmitDoctorSegmentationCommand request,
        CancellationToken cancellationToken)
    {
        var userId = _currentUser.UserId
            ?? throw new UnauthorizedAccessException("User must be authenticated to submit segmentations.");

        var tumorCase = await _caseRepository.GetByIdWithFullTreeAsync(request.CaseId, cancellationToken)
            ?? throw new NotFoundException(nameof(BrainTumorCase), request.CaseId);

        if (tumorCase.Scan == null)
        {
            throw new DomainValidationException("Ca bệnh chưa có chuỗi xung MRI để nộp phân đoạn.");
        }

        if (tumorCase.Status != CaseStatus.REVIEWED && tumorCase.Status != CaseStatus.FINALIZED)
        {
            throw new DomainValidationException("Ca bệnh cần hoàn tất phân đoạn AI trước khi bác sĩ nộp bản phân vùng.");
        }

        var submitter = await _userRepository.GetByIdAsync(userId, cancellationToken)
            ?? throw new NotFoundException(nameof(User), userId);

        if (submitter.HospitalId != tumorCase.HospitalId)
        {
            throw new PermissionDeniedException("Chỉ bác sĩ cùng cơ sở khám chữa bệnh mới được nộp bản phân vùng cho ca này.");
        }

        var fileNameLower = request.SegFileName.Trim().ToLowerInvariant();
        if (!fileNameLower.EndsWith(".nii") && !fileNameLower.EndsWith(".nii.gz"))
        {
            throw new DomainValidationException("Định dạng file phân vùng không hợp lệ. Vui lòng nộp file .nii hoặc .nii.gz.");
        }

        var existingCaseSubmissions = await _submittedCaseRepository.GetByCaseIdAsync(tumorCase.Id, cancellationToken);
        var hasInFlightOrAccepted = existingCaseSubmissions.Any(s =>
            s.SubmitterId == submitter.Id &&
            (s.Status == SubmissionStatus.IS_PENDING ||
             s.Status == SubmissionStatus.REVIEWER1_ACCEPTED ||
             s.Status == SubmissionStatus.ACCEPTED));

        if (hasInFlightOrAccepted)
        {
            throw new DomainValidationException(
                "Bạn đã nộp bản phân vùng đang chờ duyệt hoặc đã được phê duyệt cho ca bệnh này.");
        }

        var reviewer1 = await _reviewerSelectionService.SelectReviewer1Async(
            tumorCase.HospitalId,
            submitter.Id,
            submitter.MaChucDanh,
            submitter.TitleTier,
            cancellationToken);

        if (reviewer1 == null)
        {
            throw new DomainValidationException(
                "Hiện chưa tìm thấy bác sĩ đủ điều kiện duyệt cấp 1 cùng bệnh viện theo quy tắc chức danh. Vui lòng kiểm tra nhân sự bệnh viện.");
        }

        var ext = fileNameLower.EndsWith(".nii.gz") ? ".nii.gz" : ".nii";
        var submissionId = Guid.NewGuid();
        var relativePath = $"neuroscan-masks/cases/{tumorCase.Id}/submissions/{submissionId}{ext}";
        var savedPath = await _storageService.SaveFileAsync(relativePath, request.SegFileStream, cancellationToken);

        var submittedCase = new SubmittedCase(
            caseId: tumorCase.Id,
            submitterId: submitter.Id,
            hospitalId: tumorCase.HospitalId,
            segFilePath: savedPath,
            reviewer1Id: reviewer1.Id,
            submitterNote: request.SubmitterNote);

        reviewer1.RecordReviewAssignment();
        await _submittedCaseRepository.AddAsync(submittedCase, cancellationToken);
        await _userRepository.UpdateAsync(reviewer1, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return new SubmitDoctorSegmentationResult(
            submittedCase.Id,
            submittedCase.CaseId,
            submittedCase.Status.ToString(),
            reviewer1.Id,
            reviewer1.FullName,
            reviewer1.MaChucDanh,
            submittedCase.CreatedAt);
    }
}
