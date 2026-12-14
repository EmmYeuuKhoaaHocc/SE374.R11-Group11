namespace HospitalCore.Infrastructure.Inference;

public sealed class RabbitMqOptions
{
    public const string SectionName = "RabbitMq";

    public string HostName { get; set; } = "localhost";
    public int Port { get; set; } = 5672;
    public string UserName { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
    public string VirtualHost { get; set; } = "/";
    public string Exchange { get; set; } = "neuroscan.inference";

    // Inference workflow
    public string RequestQueue { get; set; } = "neuroscan.inference.requests";
    public string RequestRoutingKey { get; set; } = "inference.request";
    public string ResultQueue { get; set; } = "neuroscan.inference.results";
    public string ResultRoutingKeyPattern { get; set; } = "inference.result.#";

    // Preprocessing workflow (Trainer Task 1)
    public string PreprocessRequestQueue { get; set; } = "neuroscan.preprocess.requests";
    public string PreprocessRequestRoutingKey { get; set; } = "preprocess.request";
    public string PreprocessResultQueue { get; set; } = "neuroscan.preprocess.results";
    public string PreprocessResultRoutingKeyPattern { get; set; } = "preprocess.result.#";

    // Continual Training workflow (Trainer Task 2)
    public string TrainingRequestQueue { get; set; } = "neuroscan.training.requests";
    public string TrainingRequestRoutingKey { get; set; } = "training.start";
    public string TrainingResultQueue { get; set; } = "neuroscan.training.results";
    public string TrainingResultRoutingKeyPattern { get; set; } = "training.result.#";

    // Hot-reload fanout event routing key (consumed by Inference Workers)
    public string ModelReloadRoutingKey { get; set; } = "model.reload";

    // Continual learning threshold & SeaweedFS S3 buckets
    public int TrainingBatchThreshold { get; set; } = 50;
    public string TrainingBucket { get; set; } = "neuroscan-training";
    public string ModelsBucket { get; set; } = "neuroscan-models";
    public string TrainDataBucket { get; set; } = "train_data_v1";
    public string ValDataBucket { get; set; } = "val_data";

    public uint MaxMessageSizeBytes { get; set; } = 536_870_912; // 512 MiB
    public int NumPasses { get; set; } = 20;
    public int MaxRetries { get; set; } = 3;
    public int RetryDelayMs { get; set; } = 5000;

    public string RetryExchange => $"{Exchange}.retry";
    public string DlxExchange => $"{Exchange}.dlx";
    public string RequestRetryQueue => $"{RequestQueue}.retry";
    public string RequestDlq => $"{RequestQueue}.dlq";
    public string ResultRetryQueue => $"{ResultQueue}.retry";
    public string ResultDlq => $"{ResultQueue}.dlq";
    public string PreprocessRequestRetryQueue => $"{PreprocessRequestQueue}.retry";
    public string PreprocessRequestDlq => $"{PreprocessRequestQueue}.dlq";
    public string PreprocessResultRetryQueue => $"{PreprocessResultQueue}.retry";
    public string PreprocessResultDlq => $"{PreprocessResultQueue}.dlq";
    public string TrainingRequestRetryQueue => $"{TrainingRequestQueue}.retry";
    public string TrainingRequestDlq => $"{TrainingRequestQueue}.dlq";
    public string TrainingResultRetryQueue => $"{TrainingResultQueue}.retry";
    public string TrainingResultDlq => $"{TrainingResultQueue}.dlq";
}
