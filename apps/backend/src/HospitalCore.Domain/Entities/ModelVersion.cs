using HospitalCore.Domain.Common;
using HospitalCore.Domain.Enums;
using HospitalCore.Domain.Exceptions;

namespace HospitalCore.Domain.Entities;

public class ModelVersion : BaseEntity
{
    public string Version { get; private set; } = string.Empty;
    public string? BaseVersion { get; private set; }
    public string WeightsS3Key { get; private set; } = string.Empty;
    public string CalibrationS3Key { get; private set; } = string.Empty;
    public string? ManifestS3Key { get; private set; }
    public ModelVersionStatus Status { get; private set; }
    public bool IsActive { get; private set; }

    public double? DiceWt { get; private set; }
    public double? DiceTc { get; private set; }
    public double? DiceEt { get; private set; }
    public double? DiceMean { get; private set; }
    public double? CoverageWt { get; private set; }
    public double? CoverageTc { get; private set; }
    public double? CoverageEt { get; private set; }
    public string? CalibrationJson { get; private set; }
    public double? WiseFtLambda { get; private set; }

    public int NewCasesCount { get; private set; }
    public int ReplayCasesCount { get; private set; }
    public string? Notes { get; private set; }
    public string? ErrorMessage { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset? ActivatedAt { get; private set; }

    protected ModelVersion() : base() { }

    public ModelVersion(
        string version,
        string? baseVersion,
        string weightsS3Key,
        string calibrationS3Key,
        int newCasesCount = 0,
        int replayCasesCount = 0,
        ModelVersionStatus status = ModelVersionStatus.TRAINING,
        bool isActive = false,
        string? notes = null)
        : base()
    {
        if (string.IsNullOrWhiteSpace(version))
        {
            throw new DomainValidationException("Model version identifier is required.");
        }

        Version = version.Trim();
        BaseVersion = string.IsNullOrWhiteSpace(baseVersion) ? null : baseVersion.Trim();
        WeightsS3Key = weightsS3Key.Trim();
        CalibrationS3Key = calibrationS3Key.Trim();
        NewCasesCount = newCasesCount;
        ReplayCasesCount = replayCasesCount;
        Status = status;
        IsActive = isActive;
        Notes = notes?.Trim();
        CreatedAt = DateTimeOffset.UtcNow;
        if (isActive)
        {
            ActivatedAt = DateTimeOffset.UtcNow;
        }
    }

    public void MarkActive(
        string weightsS3Key,
        string calibrationS3Key,
        string? manifestS3Key,
        double? diceWt,
        double? diceTc,
        double? diceEt,
        double? diceMean,
        double? coverageWt,
        double? coverageTc,
        double? coverageEt,
        string? calibrationJson,
        double? wiseFtLambda,
        int newCasesCount,
        int replayCasesCount,
        string? notes = null)
    {
        WeightsS3Key = weightsS3Key.Trim();
        CalibrationS3Key = calibrationS3Key.Trim();
        ManifestS3Key = string.IsNullOrWhiteSpace(manifestS3Key) ? null : manifestS3Key.Trim();
        DiceWt = diceWt;
        DiceTc = diceTc;
        DiceEt = diceEt;
        DiceMean = diceMean;
        CoverageWt = coverageWt;
        CoverageTc = coverageTc;
        CoverageEt = coverageEt;
        CalibrationJson = calibrationJson;
        WiseFtLambda = wiseFtLambda;
        NewCasesCount = newCasesCount;
        ReplayCasesCount = replayCasesCount;
        if (!string.IsNullOrWhiteSpace(notes))
        {
            Notes = notes.Trim();
        }
        ErrorMessage = null;
        Status = ModelVersionStatus.ACTIVE;
        IsActive = true;
        ActivatedAt = DateTimeOffset.UtcNow;
    }

    public void Deactivate()
    {
        IsActive = false;
    }

    public void MarkGateRejected(
        double? diceWt,
        double? diceTc,
        double? diceEt,
        double? diceMean,
        double? coverageWt,
        double? coverageTc,
        double? coverageEt,
        double? wiseFtLambda,
        string reason)
    {
        DiceWt = diceWt;
        DiceTc = diceTc;
        DiceEt = diceEt;
        DiceMean = diceMean;
        CoverageWt = coverageWt;
        CoverageTc = coverageTc;
        CoverageEt = coverageEt;
        WiseFtLambda = wiseFtLambda;
        ErrorMessage = reason.Trim();
        Status = ModelVersionStatus.GATE_REJECTED;
        IsActive = false;
    }

    public void MarkFailed(string error)
    {
        ErrorMessage = string.IsNullOrWhiteSpace(error) ? "Training failed" : error.Trim();
        Status = ModelVersionStatus.FAILED;
        IsActive = false;
    }
}
