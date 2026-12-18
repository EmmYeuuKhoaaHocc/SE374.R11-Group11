using HospitalCore.Domain.Common;

namespace HospitalCore.Domain.Entities;

public class MriScan : BaseEntity
{
    public Guid CaseId { get; private set; }
    public string FlairPath { get; private set; } = string.Empty;
    public string T1Path { get; private set; } = string.Empty;
    public string T1cePath { get; private set; } = string.Empty;
    public string T2Path { get; private set; } = string.Empty;
    public double VoxelSpacingX { get; private set; }
    public double VoxelSpacingY { get; private set; }
    public double VoxelSpacingZ { get; private set; }
    public string FilesChecksumSha256 { get; private set; } = string.Empty;
    public DateTimeOffset CreatedAt { get; private set; }

    // Navigation
    public BrainTumorCase Case { get; private set; } = null!;
    public AiInference? Inference { get; private set; }

    protected MriScan() : base() { }

    public MriScan(
        Guid caseId,
        string flairPath,
        string t1Path,
        string t1cePath,
        string t2Path,
        string filesChecksumSha256,
        double voxelSpacingX = 1.0,
        double voxelSpacingY = 1.0,
        double voxelSpacingZ = 1.0) : base()
    {
        CaseId = caseId;
        FlairPath = flairPath;
        T1Path = t1Path;
        T1cePath = t1cePath;
        T2Path = t2Path;
        FilesChecksumSha256 = filesChecksumSha256;
        VoxelSpacingX = voxelSpacingX;
        VoxelSpacingY = voxelSpacingY;
        VoxelSpacingZ = voxelSpacingZ;
        CreatedAt = DateTimeOffset.UtcNow;
    }

    public void AttachInference(AiInference inference)
    {
        Inference = inference;
    }

    public void UpdateScanFiles(
        string flairPath,
        string t1Path,
        string t1cePath,
        string t2Path,
        string filesChecksumSha256)
    {
        FlairPath = flairPath;
        T1Path = t1Path;
        T1cePath = t1cePath;
        T2Path = t2Path;
        FilesChecksumSha256 = filesChecksumSha256;
    }
}

