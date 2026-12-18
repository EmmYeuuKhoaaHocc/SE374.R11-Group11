namespace HospitalCore.Application.Common.Interfaces.Inference;

public interface IInferencePipelineService
{
    void EnqueueInference(Guid caseId);
    void EnqueuePreprocess(Guid submittedCaseId);
    Task<Guid> TriggerTrainingAsync(bool force, string reason, CancellationToken ct = default);
}
