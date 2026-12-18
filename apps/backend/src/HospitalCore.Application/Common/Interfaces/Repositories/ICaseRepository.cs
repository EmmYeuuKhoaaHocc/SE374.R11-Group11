using HospitalCore.Domain.Entities;

namespace HospitalCore.Application.Common.Interfaces.Repositories;

public interface ICaseRepository
{
    Task<BrainTumorCase?> GetByIdWithFullTreeAsync(Guid caseId, CancellationToken ct = default);
    Task<BrainTumorCase?> GetByIdAsync(Guid caseId, CancellationToken ct = default);
    Task<IReadOnlyList<BrainTumorCase>> GetDoctorCasesAsync(Guid doctorId, int page, int pageSize, CancellationToken ct = default);
    Task AddAsync(BrainTumorCase tumorCase, CancellationToken ct = default);
    Task UpdateAsync(BrainTumorCase tumorCase, CancellationToken ct = default);
    Task AddScanAsync(MriScan scan, CancellationToken ct = default);
    Task AddInferenceAsync(AiInference inference, CancellationToken ct = default);
}

