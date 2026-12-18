using System.IO.Compression;
using System.Text.Json.Serialization;
using HospitalCore.Application.Common.Interfaces.Storage;

namespace HospitalCore.Infrastructure.Inference;

internal sealed class RabbitMqInferenceRequestMessage
{
    [JsonPropertyName("case_id")]
    public string CaseId { get; set; } = string.Empty;

    [JsonPropertyName("mri_scan_id")]
    public string MriScanId { get; set; } = string.Empty;

    [JsonPropertyName("correlation_id")]
    public string CorrelationId { get; set; } = string.Empty;

    [JsonPropertyName("num_passes")]
    public int NumPasses { get; set; } = 20;

    [JsonPropertyName("sequences")]
    public RabbitMqSequencesDto Sequences { get; set; } = new();
}

internal sealed class RabbitMqSequencesDto
{
    [JsonPropertyName("flair_b64")]
    public string FlairB64 { get; set; } = string.Empty;

    [JsonPropertyName("t1_b64")]
    public string T1B64 { get; set; } = string.Empty;

    [JsonPropertyName("t1ce_b64")]
    public string T1ceB64 { get; set; } = string.Empty;

    [JsonPropertyName("t2_b64")]
    public string T2B64 { get; set; } = string.Empty;
}

internal sealed class RabbitMqProgressMessage
{
    [JsonPropertyName("case_id")]
    public string CaseId { get; set; } = string.Empty;

    [JsonPropertyName("stage")]
    public string? Stage { get; set; }

    [JsonPropertyName("message")]
    public string? Message { get; set; }
}

internal sealed class RabbitMqCompletedMessage
{
    [JsonPropertyName("case_id")]
    public string CaseId { get; set; } = string.Empty;

    [JsonPropertyName("execution_duration_ms")]
    public int ExecutionDurationMs { get; set; }

    [JsonPropertyName("response")]
    public RabbitMqWorkerResponseDto? Response { get; set; }

    [JsonPropertyName("masks_b64")]
    public RabbitMqMasksB64Dto? MasksB64 { get; set; }
}

internal sealed class RabbitMqWorkerResponseDto
{
    [JsonPropertyName("task_id")]
    public string TaskId { get; set; } = string.Empty;

    [JsonPropertyName("model_version")]
    public string? ModelVersion { get; set; }

    [JsonPropertyName("volumes_cm3")]
    public object? VolumesCm3 { get; set; }

    [JsonPropertyName("calibration_factors")]
    public object? CalibrationFactors { get; set; }
}

internal sealed class RabbitMqMasksB64Dto
{
    [JsonPropertyName("p05_nii_gz_b64")]
    public string? P05NiiGzB64 { get; set; }

    [JsonPropertyName("p50_nii_gz_b64")]
    public string? P50NiiGzB64 { get; set; }

    [JsonPropertyName("p95_nii_gz_b64")]
    public string? P95NiiGzB64 { get; set; }
}

internal sealed class RabbitMqFailedMessage
{
    [JsonPropertyName("case_id")]
    public string CaseId { get; set; } = string.Empty;

    [JsonPropertyName("error")]
    public string? Error { get; set; }
}

// ---------- Preprocess Messages (Trainer Task 1) ----------

internal sealed class RabbitMqPreprocessRequestMessage
{
    [JsonPropertyName("submission_id")]
    public string SubmissionId { get; set; } = string.Empty;

    [JsonPropertyName("case_id")]
    public string CaseId { get; set; } = string.Empty;

    [JsonPropertyName("case_number")]
    public string CaseNumber { get; set; } = string.Empty;

    [JsonPropertyName("hospital_id")]
    public string HospitalId { get; set; } = string.Empty;

    [JsonPropertyName("flair_s3_bucket")]
    public string FlairS3Bucket { get; set; } = string.Empty;

    [JsonPropertyName("flair_s3_key")]
    public string FlairS3Key { get; set; } = string.Empty;

    [JsonPropertyName("t1_s3_bucket")]
    public string T1S3Bucket { get; set; } = string.Empty;

    [JsonPropertyName("t1_s3_key")]
    public string T1S3Key { get; set; } = string.Empty;

    [JsonPropertyName("t1ce_s3_bucket")]
    public string T1ceS3Bucket { get; set; } = string.Empty;

    [JsonPropertyName("t1ce_s3_key")]
    public string T1ceS3Key { get; set; } = string.Empty;

    [JsonPropertyName("t2_s3_bucket")]
    public string T2S3Bucket { get; set; } = string.Empty;

    [JsonPropertyName("t2_s3_key")]
    public string T2S3Key { get; set; } = string.Empty;

    [JsonPropertyName("seg_s3_bucket")]
    public string SegS3Bucket { get; set; } = string.Empty;

    [JsonPropertyName("seg_s3_key")]
    public string SegS3Key { get; set; } = string.Empty;

    [JsonPropertyName("output_s3_bucket")]
    public string OutputS3Bucket { get; set; } = "neuroscan-training";

    [JsonPropertyName("output_prefix")]
    public string OutputPrefix { get; set; } = "hospital_npy";
}

internal sealed class RabbitMqPreprocessCompletedMessage
{
    [JsonPropertyName("submission_id")]
    public string SubmissionId { get; set; } = string.Empty;

    [JsonPropertyName("case_id")]
    public string CaseId { get; set; } = string.Empty;

    [JsonPropertyName("npy_image_s3_key")]
    public string NpyImageS3Key { get; set; } = string.Empty;

    [JsonPropertyName("npy_seg_s3_key")]
    public string NpySegS3Key { get; set; } = string.Empty;

    [JsonPropertyName("npy_meta_s3_key")]
    public string NpyMetaS3Key { get; set; } = string.Empty;

    [JsonPropertyName("flair_fingerprint")]
    public string? FlairFingerprint { get; set; }
}

internal sealed class RabbitMqPreprocessFailedMessage
{
    [JsonPropertyName("submission_id")]
    public string SubmissionId { get; set; } = string.Empty;

    [JsonPropertyName("case_id")]
    public string CaseId { get; set; } = string.Empty;

    [JsonPropertyName("error")]
    public string? Error { get; set; }
}

// ---------- Continual Training Messages (Trainer Task 2) ----------

internal sealed class RabbitMqTrainingCaseInputDto
{
    [JsonPropertyName("submission_id")]
    public string SubmissionId { get; set; } = string.Empty;

    [JsonPropertyName("case_id")]
    public string CaseId { get; set; } = string.Empty;

    [JsonPropertyName("hospital_id")]
    public string HospitalId { get; set; } = string.Empty;

    [JsonPropertyName("npy_image_s3_key")]
    public string NpyImageS3Key { get; set; } = string.Empty;

    [JsonPropertyName("npy_seg_s3_key")]
    public string NpySegS3Key { get; set; } = string.Empty;

    [JsonPropertyName("npy_meta_s3_key")]
    public string NpyMetaS3Key { get; set; } = string.Empty;

    [JsonPropertyName("flair_fingerprint")]
    public string? FlairFingerprint { get; set; }
}

internal sealed class RabbitMqTrainingStartMessage
{
    [JsonPropertyName("model_version_id")]
    public string ModelVersionId { get; set; } = string.Empty;

    [JsonPropertyName("new_version")]
    public string NewVersion { get; set; } = string.Empty;

    [JsonPropertyName("base_version")]
    public string BaseVersion { get; set; } = string.Empty;

    [JsonPropertyName("base_weights_s3_bucket")]
    public string BaseWeightsS3Bucket { get; set; } = "neuroscan-models";

    [JsonPropertyName("base_weights_s3_key")]
    public string BaseWeightsS3Key { get; set; } = string.Empty;

    [JsonPropertyName("base_calibration_s3_key")]
    public string BaseCalibrationS3Key { get; set; } = string.Empty;

    [JsonPropertyName("output_models_bucket")]
    public string OutputModelsBucket { get; set; } = "neuroscan-models";

    [JsonPropertyName("output_training_bucket")]
    public string OutputTrainingBucket { get; set; } = "neuroscan-training";

    [JsonPropertyName("train_data_bucket")]
    public string TrainDataBucket { get; set; } = "train_data_v1";

    [JsonPropertyName("val_data_bucket")]
    public string ValDataBucket { get; set; } = "val_data";

    [JsonPropertyName("new_cases")]
    public List<RabbitMqTrainingCaseInputDto> NewCases { get; set; } = new();
}

internal sealed class RabbitMqTrainingCompletedMessage
{
    [JsonPropertyName("model_version_id")]
    public string ModelVersionId { get; set; } = string.Empty;

    [JsonPropertyName("new_version")]
    public string NewVersion { get; set; } = string.Empty;

    [JsonPropertyName("base_version")]
    public string BaseVersion { get; set; } = string.Empty;

    [JsonPropertyName("gate_passed")]
    public bool GatePassed { get; set; }

    [JsonPropertyName("gate_reason")]
    public string? GateReason { get; set; }

    [JsonPropertyName("weights_s3_key")]
    public string WeightsS3Key { get; set; } = string.Empty;

    [JsonPropertyName("calibration_s3_key")]
    public string CalibrationS3Key { get; set; } = string.Empty;

    [JsonPropertyName("manifest_s3_key")]
    public string? ManifestS3Key { get; set; }

    [JsonPropertyName("dice_wt")]
    public double? DiceWt { get; set; }

    [JsonPropertyName("dice_tc")]
    public double? DiceTc { get; set; }

    [JsonPropertyName("dice_et")]
    public double? DiceEt { get; set; }

    [JsonPropertyName("dice_mean")]
    public double? DiceMean { get; set; }

    [JsonPropertyName("coverage_wt")]
    public double? CoverageWt { get; set; }

    [JsonPropertyName("coverage_tc")]
    public double? CoverageTc { get; set; }

    [JsonPropertyName("coverage_et")]
    public double? CoverageEt { get; set; }

    [JsonPropertyName("wise_ft_lambda")]
    public double? WiseFtLambda { get; set; }

    [JsonPropertyName("new_cases_count")]
    public int NewCasesCount { get; set; }

    [JsonPropertyName("replay_cases_count")]
    public int ReplayCasesCount { get; set; }

    [JsonPropertyName("used_submission_ids")]
    public List<string>? UsedSubmissionIds { get; set; }

    [JsonPropertyName("calibration_factors")]
    public object? CalibrationFactors { get; set; }
}

internal sealed class RabbitMqTrainingFailedMessage
{
    [JsonPropertyName("model_version_id")]
    public string ModelVersionId { get; set; } = string.Empty;

    [JsonPropertyName("new_version")]
    public string NewVersion { get; set; } = string.Empty;

    [JsonPropertyName("error")]
    public string? Error { get; set; }
}

// ---------- Inference Worker Atomic Hot-Reload Broadcast ----------

internal sealed class RabbitMqModelReloadMessage
{
    [JsonPropertyName("model_version_id")]
    public string ModelVersionId { get; set; } = string.Empty;

    [JsonPropertyName("version")]
    public string Version { get; set; } = string.Empty;

    [JsonPropertyName("weights_s3_bucket")]
    public string WeightsS3Bucket { get; set; } = "neuroscan-models";

    [JsonPropertyName("weights_s3_key")]
    public string WeightsS3Key { get; set; } = string.Empty;

    [JsonPropertyName("calibration_s3_bucket")]
    public string CalibrationS3Bucket { get; set; } = "neuroscan-models";

    [JsonPropertyName("calibration_s3_key")]
    public string CalibrationS3Key { get; set; } = string.Empty;
}

internal static class RabbitMqPayloadCodec
{
    public static (string Bucket, string Key) ParseSeaweedS3Location(string storagePath, string defaultBucket)
    {
        var normalized = (storagePath ?? string.Empty).Replace('\\', '/').Trim('/');
        if (normalized.StartsWith("buckets/", StringComparison.OrdinalIgnoreCase))
        {
            var rest = normalized["buckets/".Length..];
            var slashIdx = rest.IndexOf('/');
            if (slashIdx > 0)
            {
                return (rest[..slashIdx], rest[(slashIdx + 1)..]);
            }
        }

        return (defaultBucket, normalized);
    }
    public static async Task<string> ReadAndEncodeNiftiAsync(
        IStorageService storage,
        string storagePath,
        CancellationToken ct)
    {
        await using var sourceStream = await storage.OpenReadStreamAsync(storagePath, ct);
        using var rawBuffer = new MemoryStream();
        await sourceStream.CopyToAsync(rawBuffer, ct);

        var bytes = rawBuffer.ToArray();
        var isGzipped = bytes.Length >= 2 && bytes[0] == 0x1F && bytes[1] == 0x8B;
        if (isGzipped)
        {
            return Convert.ToBase64String(bytes);
        }

        using var compressedStream = new MemoryStream();
        await using (var gzip = new GZipStream(compressedStream, CompressionLevel.Fastest, leaveOpen: true))
        {
            await gzip.WriteAsync(bytes, ct);
        }

        return Convert.ToBase64String(compressedStream.GetBuffer(), 0, (int)compressedStream.Length);
    }

    public static async Task<string> SaveBase64MaskAsync(
        IStorageService storage,
        string targetPath,
        string base64Payload,
        CancellationToken ct)
    {
        var bytes = Convert.FromBase64String(base64Payload);
        using var stream = new MemoryStream(bytes, writable: false);
        return await storage.SaveFileAsync(targetPath, stream, ct);
    }
}
