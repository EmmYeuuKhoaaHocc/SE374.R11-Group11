using HospitalCore.Domain.Common;

namespace HospitalCore.Domain.Entities;

public class AiInference : BaseEntity
{
    public Guid ScanId { get; private set; }
    public string TaskId { get; private set; } = string.Empty;
    public string Status { get; private set; } = "PENDING";
    public string P05MaskPath { get; private set; } = string.Empty;
    public string P50MaskPath { get; private set; } = string.Empty;
    public string P95MaskPath { get; private set; } = string.Empty;
    public string MetricsJson { get; private set; } = "{}";
    public int ExecutionDurationMs { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }

    // Navigation
    public MriScan Scan { get; private set; } = null!;

    protected AiInference() : base() { }

    public AiInference(
        Guid scanId,
        string taskId,
        string status,
        string p05MaskPath,
        string p50MaskPath,
        string p95MaskPath,
        string metricsJson,
        int executionDurationMs) : base()
    {
        ScanId = scanId;
        TaskId = taskId.Trim();
        Status = status.Trim().ToUpperInvariant();
        P05MaskPath = p05MaskPath;
        P50MaskPath = p50MaskPath;
        P95MaskPath = p95MaskPath;
        MetricsJson = string.IsNullOrWhiteSpace(metricsJson) ? "{}" : metricsJson;
        ExecutionDurationMs = executionDurationMs;
        CreatedAt = DateTimeOffset.UtcNow;
    }

    public void UpdateResults(
        string p05MaskPath,
        string p50MaskPath,
        string p95MaskPath,
        string metricsJson,
        int durationMs)
    {
        P05MaskPath = p05MaskPath;
        P50MaskPath = p50MaskPath;
        P95MaskPath = p95MaskPath;
        MetricsJson = metricsJson;
        ExecutionDurationMs = durationMs;
        Status = "COMPLETED";
    }

    public void MarkFailed(string reasonJson)
    {
        Status = "FAILED";
        MetricsJson = reasonJson;
    }
}

