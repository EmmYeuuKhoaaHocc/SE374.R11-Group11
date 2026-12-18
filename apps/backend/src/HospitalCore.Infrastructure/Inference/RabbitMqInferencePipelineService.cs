using System.Text.Json;
using System.Threading.Channels;
using HospitalCore.Application.Common.Interfaces.Inference;
using HospitalCore.Application.Common.Interfaces.Notifications;
using HospitalCore.Application.Common.Interfaces.Repositories;
using HospitalCore.Application.Common.Interfaces.Storage;
using HospitalCore.Domain.Entities;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using RabbitMQ.Client;
using RabbitMQ.Client.Events;
using RabbitMQ.Client.Exceptions;

namespace HospitalCore.Infrastructure.Inference;

/// <summary>
/// Asynchronous RabbitMQ-backed AI inference orchestrator with DLX/TTL delayed retries:
/// 1) Publishes compressed 4-modality MRI payloads to a durable topic exchange (with publish retries).
/// 2) Consumes progress, completion (3 .nii.gz mask streams + metrics), and failure messages;
///    retries transient persistence failures via a 5s TTL retry queue up to MaxRetries, then routes to DLQ.
/// </summary>
public sealed class RabbitMqInferencePipelineService : BackgroundService, IInferencePipelineService
{
    private readonly Channel<Guid> _publishQueue = Channel.CreateUnbounded<Guid>(new UnboundedChannelOptions
    {
        SingleWriter = false,
        SingleReader = true
    });

    private readonly Channel<Guid> _preprocessQueue = Channel.CreateUnbounded<Guid>(new UnboundedChannelOptions
    {
        SingleWriter = false,
        SingleReader = true
    });

    private readonly SemaphoreSlim _connectionLock = new(1, 1);
    private readonly IServiceProvider _serviceProvider;
    private readonly RabbitMqOptions _options;
    private readonly ILogger<RabbitMqInferencePipelineService> _logger;
    private IConnection? _connection;

    public RabbitMqInferencePipelineService(
        IServiceProvider serviceProvider,
        IOptions<RabbitMqOptions> options,
        ILogger<RabbitMqInferencePipelineService> logger)
    {
        _serviceProvider = serviceProvider;
        _options = options.Value;
        _logger = logger;
    }

    public void EnqueueInference(Guid caseId)
    {
        _logger.LogInformation("Queuing case '{CaseId}' for asynchronous RabbitMQ AI inference", caseId);
        _publishQueue.Writer.TryWrite(caseId);
    }

    public void EnqueuePreprocess(Guid submittedCaseId)
    {
        _logger.LogInformation("Queuing submitted case '{SubmissionId}' for .npy preprocessing on RabbitMQ", submittedCaseId);
        _preprocessQueue.Writer.TryWrite(submittedCaseId);
    }

    public async Task<Guid> TriggerTrainingAsync(bool force, string reason, CancellationToken ct = default)
    {
        using var scope = _serviceProvider.CreateScope();
        var modelRepo = scope.ServiceProvider.GetRequiredService<IModelVersionRepository>();
        var submittedRepo = scope.ServiceProvider.GetRequiredService<ISubmittedCaseRepository>();
        var unitOfWork = scope.ServiceProvider.GetRequiredService<IUnitOfWork>();

        if (await modelRepo.HasTrainingInProgressAsync(ct))
        {
            throw new HospitalCore.Domain.Exceptions.DomainValidationException(
                "Đã có một tác vụ huấn luyện mô hình đang chạy. Vui lòng chờ hoàn tất.");
        }

        var readyCases = await submittedRepo.GetReadyForTrainingAsync(ct);
        if (readyCases.Count == 0)
        {
            throw new HospitalCore.Domain.Exceptions.DomainValidationException(
                "Chưa có ca bệnh nào đã được chuẩn hóa .npy để huấn luyện liên tục.");
        }

        if (!force && readyCases.Count < _options.TrainingBatchThreshold)
        {
            throw new HospitalCore.Domain.Exceptions.DomainValidationException(
                $"Chưa đạt ngưỡng tối thiểu {_options.TrainingBatchThreshold} ca .npy mới (hiện có {readyCases.Count} ca).");
        }

        var allVersions = await modelRepo.GetAllOrderedAsync(ct);
        var activeModel = await modelRepo.GetActiveAsync(ct);
        var baseVersion = activeModel?.Version ?? "v1.0.0";
        var baseWeightsKey = activeModel?.WeightsS3Key ?? "v1.0.0/unet3d_final_fp32.pth";
        var baseCalibKey = activeModel?.CalibrationS3Key ?? "v1.0.0/calibration_cache.json";
        var newVersion = ComputeNextVersion(allVersions.Select(v => v.Version));

        var mv = new ModelVersion(
            version: newVersion,
            baseVersion: baseVersion,
            weightsS3Key: $"{newVersion}/unet3d_production_wise_ft.pth",
            calibrationS3Key: $"{newVersion}/calibration_cache.json",
            newCasesCount: readyCases.Count,
            replayCasesCount: readyCases.Count,
            status: HospitalCore.Domain.Enums.ModelVersionStatus.TRAINING,
            isActive: false,
            notes: reason);

        await modelRepo.AddAsync(mv, ct);
        await unitOfWork.SaveChangesAsync(ct);

        var message = new RabbitMqTrainingStartMessage
        {
            ModelVersionId = mv.Id.ToString(),
            NewVersion = mv.Version,
            BaseVersion = baseVersion,
            BaseWeightsS3Bucket = _options.ModelsBucket,
            BaseWeightsS3Key = baseWeightsKey,
            BaseCalibrationS3Key = baseCalibKey,
            OutputModelsBucket = _options.ModelsBucket,
            OutputTrainingBucket = _options.TrainingBucket,
            TrainDataBucket = _options.TrainDataBucket,
            ValDataBucket = _options.ValDataBucket,
            NewCases = readyCases.Select(s => new RabbitMqTrainingCaseInputDto
            {
                SubmissionId = s.Id.ToString(),
                CaseId = s.CaseId.ToString(),
                HospitalId = s.HospitalId.ToString(),
                NpyImageS3Key = RabbitMqPayloadCodec.ParseSeaweedS3Location(s.NpyImagePath ?? string.Empty, _options.TrainingBucket).Key,
                NpySegS3Key = RabbitMqPayloadCodec.ParseSeaweedS3Location(s.NpySegPath ?? string.Empty, _options.TrainingBucket).Key,
                NpyMetaS3Key = RabbitMqPayloadCodec.ParseSeaweedS3Location(s.NpyMetaPath ?? string.Empty, _options.TrainingBucket).Key,
                FlairFingerprint = s.FlairFingerprint
            }).ToList()
        };

        try
        {
            await PublishJsonMessageAsync(_options.TrainingRequestRoutingKey, message, Guid.NewGuid().ToString("N"), ct);
            _logger.LogInformation(
                "Published '{RoutingKey}' for ModelVersion '{Version}' (id={ModelVersionId}, base={BaseVersion}, newCases={Count})",
                _options.TrainingRequestRoutingKey,
                mv.Version,
                mv.Id,
                baseVersion,
                readyCases.Count);
        }
        catch (Exception ex)
        {
            mv.MarkFailed($"Không thể gửi tác vụ training tới RabbitMQ: {ex.Message}");
            await modelRepo.UpdateAsync(mv, ct);
            await unitOfWork.SaveChangesAsync(ct);
            throw;
        }

        return mv.Id;
    }

    private static string ComputeNextVersion(IEnumerable<string> existingVersions)
    {
        var maxPatch = 0;
        foreach (var raw in existingVersions)
        {
            var trimmed = (raw ?? string.Empty).Trim().TrimStart('v', 'V');
            var parts = trimmed.Split('.', StringSplitOptions.RemoveEmptyEntries);
            if (parts.Length >= 3 && int.TryParse(parts[2], out var patch))
            {
                if (patch > maxPatch) maxPatch = patch;
            }
        }
        return $"v1.0.{maxPatch + 1}";
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var hasCredentials = !string.IsNullOrWhiteSpace(_options.UserName) && !string.IsNullOrWhiteSpace(_options.Password);
        _logger.LogInformation(
            "RabbitMQ inference pipeline service starting (broker={Host}:{Port}, exchange={Exchange}, retryDelayMs={RetryDelayMs}, maxRetries={MaxRetries}, credentialsConfigured={HasCreds}, maxMsgBytes={MaxBytes}).",
            _options.HostName,
            _options.Port,
            _options.Exchange,
            _options.RetryDelayMs,
            _options.MaxRetries,
            hasCredentials,
            _options.MaxMessageSizeBytes);

        var publisherTask = RunPublisherLoopAsync(stoppingToken);
        var preprocessPublisherTask = RunPreprocessPublisherLoopAsync(stoppingToken);
        var inferenceConsumerTask = RunResultConsumerLoopAsync(
            _options.ResultQueue,
            _options.ResultRetryQueue,
            _options.ResultDlq,
            HandleResultDeliveryAsync,
            stoppingToken);
        var preprocessConsumerTask = RunResultConsumerLoopAsync(
            _options.PreprocessResultQueue,
            _options.PreprocessResultRetryQueue,
            _options.PreprocessResultDlq,
            HandlePreprocessResultDeliveryAsync,
            stoppingToken);
        var trainingConsumerTask = RunResultConsumerLoopAsync(
            _options.TrainingResultQueue,
            _options.TrainingResultRetryQueue,
            _options.TrainingResultDlq,
            HandleTrainingResultDeliveryAsync,
            stoppingToken);

        await Task.WhenAll(
            publisherTask,
            preprocessPublisherTask,
            inferenceConsumerTask,
            preprocessConsumerTask,
            trainingConsumerTask);
    }

    public override async Task StopAsync(CancellationToken cancellationToken)
    {
        await base.StopAsync(cancellationToken);

        if (_connection is not null)
        {
            try
            {
                await _connection.DisposeAsync();
            }
            catch (Exception ex)
            {
                _logger.LogDebug(ex, "Error disposing RabbitMQ connection on shutdown");
            }
            _connection = null;
        }

        _connectionLock.Dispose();
    }

    private async Task<IConnection> GetOrCreateConnectionAsync(CancellationToken ct)
    {
        if (_connection is { IsOpen: true })
        {
            return _connection;
        }

        await _connectionLock.WaitAsync(ct);
        try
        {
            if (_connection is { IsOpen: true })
            {
                return _connection;
            }

            if (string.IsNullOrWhiteSpace(_options.UserName) || string.IsNullOrWhiteSpace(_options.Password))
            {
                throw new InvalidOperationException(
                    "RabbitMQ credentials are missing. Pass --RabbitMq:UserName=<user> --RabbitMq:Password=<pass> via CLI " +
                    "or set RabbitMq__UserName / RabbitMq__Password environment variables.");
            }

            if (_connection is not null)
            {
                await _connection.DisposeAsync();
                _connection = null;
            }

            var factory = new ConnectionFactory
            {
                HostName = _options.HostName,
                Port = _options.Port,
                UserName = _options.UserName,
                Password = _options.Password,
                VirtualHost = _options.VirtualHost,
                MaxInboundMessageBodySize = _options.MaxMessageSizeBytes,
                AutomaticRecoveryEnabled = true
            };

            _connection = await factory.CreateConnectionAsync(ct);
            return _connection;
        }
        finally
        {
            _connectionLock.Release();
        }
    }

    private async Task RunPublisherLoopAsync(CancellationToken ct)
    {
        while (!ct.IsCancellationRequested && await _publishQueue.Reader.WaitToReadAsync(ct))
        {
            while (_publishQueue.Reader.TryRead(out var caseId))
            {
                await PublishWithRetryAsync(caseId, ct);
            }
        }
    }

    private async Task PublishWithRetryAsync(Guid caseId, CancellationToken ct)
    {
        for (var attempt = 0; attempt <= _options.MaxRetries; attempt++)
        {
            try
            {
                await PublishInferenceRequestAsync(caseId, ct);
                return;
            }
            catch (OperationCanceledException) when (ct.IsCancellationRequested)
            {
                return;
            }
            catch (Exception ex)
            {
                if (attempt < _options.MaxRetries)
                {
                    var nextAttempt = attempt + 1;
                    _logger.LogWarning(
                        ex,
                        "Failed publishing RabbitMQ inference request for case '{CaseId}' (attempt {Attempt}/{Max}); retrying in {DelayMs}ms...",
                        caseId,
                        nextAttempt,
                        _options.MaxRetries,
                        _options.RetryDelayMs);

                    PublishStageEvent(
                        caseId,
                        "inference_queued",
                        $"Đang thử lại đẩy tác vụ AI lên RabbitMQ (lần {nextAttempt}/{_options.MaxRetries})...");

                    await Task.Delay(TimeSpan.FromMilliseconds(_options.RetryDelayMs), ct);
                }
                else
                {
                    _logger.LogError(
                        ex,
                        "Exhausted {MaxRetries} publish retries for case '{CaseId}'",
                        _options.MaxRetries,
                        caseId);
                    PublishErrorEvent(
                        caseId,
                        $"Không thể đẩy tác vụ phân đoạn lên RabbitMQ sau {_options.MaxRetries} lần thử: {ex.Message}");
                }
            }
        }
    }

    private async Task PublishInferenceRequestAsync(Guid caseId, CancellationToken ct)
    {
        using var scope = _serviceProvider.CreateScope();
        var caseRepo = scope.ServiceProvider.GetRequiredService<ICaseRepository>();
        var storage = scope.ServiceProvider.GetRequiredService<IStorageService>();
        var broadcaster = scope.ServiceProvider.GetRequiredService<ICaseEventBroadcaster>();

        var tumorCase = await caseRepo.GetByIdWithFullTreeAsync(caseId, ct);
        if (tumorCase == null || tumorCase.Scan == null)
        {
            broadcaster.Publish(caseId, "error", new { message = "Không tìm thấy hồ sơ hoặc chuỗi MRI của ca bệnh." });
            return;
        }

        broadcaster.Publish(caseId, "inference_queued", new
        {
            message = "Đã lưu MRI lên SeaweedFS và đang đẩy tác vụ phân đoạn AI vào hàng đợi RabbitMQ..."
        });

        var flairTask = RabbitMqPayloadCodec.ReadAndEncodeNiftiAsync(storage, tumorCase.Scan.FlairPath, ct);
        var t1Task = RabbitMqPayloadCodec.ReadAndEncodeNiftiAsync(storage, tumorCase.Scan.T1Path, ct);
        var t1ceTask = RabbitMqPayloadCodec.ReadAndEncodeNiftiAsync(storage, tumorCase.Scan.T1cePath, ct);
        var t2Task = RabbitMqPayloadCodec.ReadAndEncodeNiftiAsync(storage, tumorCase.Scan.T2Path, ct);
        await Task.WhenAll(flairTask, t1Task, t1ceTask, t2Task);

        var message = new RabbitMqInferenceRequestMessage
        {
            CaseId = tumorCase.Id.ToString(),
            MriScanId = tumorCase.Scan.Id.ToString(),
            CorrelationId = Guid.NewGuid().ToString("N"),
            NumPasses = _options.NumPasses,
            Sequences = new RabbitMqSequencesDto
            {
                FlairB64 = await flairTask,
                T1B64 = await t1Task,
                T1ceB64 = await t1ceTask,
                T2B64 = await t2Task
            }
        };

        var bodyBytes = JsonSerializer.SerializeToUtf8Bytes(message);
        if (bodyBytes.Length > _options.MaxMessageSizeBytes)
        {
            throw new InvalidOperationException(
                $"Encoded inference payload ({bodyBytes.Length} bytes) exceeds MaxMessageSizeBytes ({_options.MaxMessageSizeBytes} bytes).");
        }

        var conn = await GetOrCreateConnectionAsync(ct);
        await EnsureTopologyAsync(conn, ct);

        var publishChannelOptions = new CreateChannelOptions(
            publisherConfirmationsEnabled: true,
            publisherConfirmationTrackingEnabled: true);
        await using var channel = await conn.CreateChannelAsync(publishChannelOptions, ct);

        var props = new BasicProperties
        {
            Persistent = true,
            ContentType = "application/json",
            CorrelationId = message.CorrelationId,
            Headers = new Dictionary<string, object?>
            {
                ["x-retry-count"] = 0
            }
        };

        await channel.BasicPublishAsync(
            exchange: _options.Exchange,
            routingKey: _options.RequestRoutingKey,
            mandatory: true,
            basicProperties: props,
            body: bodyBytes,
            cancellationToken: ct);

        _logger.LogInformation(
            "Published & broker-confirmed '{RoutingKey}' -> queue '{RequestQueue}' for case '{CaseId}' ({SizeKb} KB, correlationId={CorrelationId})",
            _options.RequestRoutingKey,
            _options.RequestQueue,
            caseId,
            bodyBytes.Length / 1024,
            message.CorrelationId);
    }

    private async Task PublishPreprocessWithRetryAsync(Guid submittedCaseId, CancellationToken ct)
    {
        for (var attempt = 0; attempt <= _options.MaxRetries; attempt++)
        {
            try
            {
                await PublishPreprocessRequestAsync(submittedCaseId, ct);
                return;
            }
            catch (OperationCanceledException) when (ct.IsCancellationRequested)
            {
                return;
            }
            catch (Exception ex)
            {
                if (attempt < _options.MaxRetries)
                {
                    var nextAttempt = attempt + 1;
                    _logger.LogWarning(
                        ex,
                        "Failed publishing preprocess request for submission '{SubmissionId}' (attempt {Attempt}/{Max}); retrying in {DelayMs}ms...",
                        submittedCaseId,
                        nextAttempt,
                        _options.MaxRetries,
                        _options.RetryDelayMs);
                    await Task.Delay(TimeSpan.FromMilliseconds(_options.RetryDelayMs), ct);
                }
                else
                {
                    _logger.LogError(ex, "Exhausted preprocess publish retries for submission '{SubmissionId}'", submittedCaseId);
                    using var scope = _serviceProvider.CreateScope();
                    var subRepo = scope.ServiceProvider.GetRequiredService<ISubmittedCaseRepository>();
                    var unitOfWork = scope.ServiceProvider.GetRequiredService<IUnitOfWork>();
                    var sub = await subRepo.GetByIdAsync(submittedCaseId, ct);
                    if (sub != null)
                    {
                        sub.MarkPreprocessFailed($"Không thể đẩy yêu cầu chuẩn hoá .npy lên RabbitMQ: {ex.Message}");
                        await subRepo.UpdateAsync(sub, ct);
                        await unitOfWork.SaveChangesAsync(ct);
                    }
                }
            }
        }
    }

    private async Task RunPreprocessPublisherLoopAsync(CancellationToken ct)
    {
        while (!ct.IsCancellationRequested && await _preprocessQueue.Reader.WaitToReadAsync(ct))
        {
            while (_preprocessQueue.Reader.TryRead(out var submittedCaseId))
            {
                await PublishPreprocessWithRetryAsync(submittedCaseId, ct);
            }
        }
    }

    private async Task PublishPreprocessRequestAsync(Guid submittedCaseId, CancellationToken ct)
    {
        using var scope = _serviceProvider.CreateScope();
        var subRepo = scope.ServiceProvider.GetRequiredService<ISubmittedCaseRepository>();
        var submission = await subRepo.GetByIdWithDetailsAsync(submittedCaseId, ct);
        if (submission == null || submission.Case?.Scan == null)
        {
            _logger.LogWarning("Cannot publish preprocess.request: submission '{SubmissionId}' or scan missing.", submittedCaseId);
            return;
        }

        var (flairBucket, flairKey) = RabbitMqPayloadCodec.ParseSeaweedS3Location(submission.Case.Scan.FlairPath, "neuroscan-scans");
        var (t1Bucket, t1Key) = RabbitMqPayloadCodec.ParseSeaweedS3Location(submission.Case.Scan.T1Path, "neuroscan-scans");
        var (t1ceBucket, t1ceKey) = RabbitMqPayloadCodec.ParseSeaweedS3Location(submission.Case.Scan.T1cePath, "neuroscan-scans");
        var (t2Bucket, t2Key) = RabbitMqPayloadCodec.ParseSeaweedS3Location(submission.Case.Scan.T2Path, "neuroscan-scans");
        var (segBucket, segKey) = RabbitMqPayloadCodec.ParseSeaweedS3Location(submission.SegFilePath, "neuroscan-masks");

        var msg = new RabbitMqPreprocessRequestMessage
        {
            SubmissionId = submission.Id.ToString(),
            CaseId = submission.CaseId.ToString(),
            CaseNumber = submission.Case.CaseNumber,
            HospitalId = submission.HospitalId.ToString(),
            FlairS3Bucket = flairBucket,
            FlairS3Key = flairKey,
            T1S3Bucket = t1Bucket,
            T1S3Key = t1Key,
            T1ceS3Bucket = t1ceBucket,
            T1ceS3Key = t1ceKey,
            T2S3Bucket = t2Bucket,
            T2S3Key = t2Key,
            SegS3Bucket = segBucket,
            SegS3Key = segKey,
            OutputS3Bucket = _options.TrainingBucket,
            OutputPrefix = $"hospital_npy/{submission.HospitalId}/{submission.Id}"
        };

        await PublishJsonMessageAsync(_options.PreprocessRequestRoutingKey, msg, submission.Id.ToString("N"), ct);
        _logger.LogInformation(
            "Published '{RoutingKey}' for submission '{SubmissionId}' (case={CaseId})",
            _options.PreprocessRequestRoutingKey,
            submission.Id,
            submission.CaseId);
    }

    private async Task PublishJsonMessageAsync<T>(string routingKey, T payload, string correlationId, CancellationToken ct)
    {
        var bodyBytes = JsonSerializer.SerializeToUtf8Bytes(payload);
        if (bodyBytes.Length > _options.MaxMessageSizeBytes)
        {
            throw new InvalidOperationException(
                $"Encoded RabbitMQ payload ({bodyBytes.Length} bytes) exceeds MaxMessageSizeBytes ({_options.MaxMessageSizeBytes} bytes).");
        }

        var conn = await GetOrCreateConnectionAsync(ct);
        await EnsureTopologyAsync(conn, ct);

        var publishChannelOptions = new CreateChannelOptions(
            publisherConfirmationsEnabled: true,
            publisherConfirmationTrackingEnabled: true);
        await using var channel = await conn.CreateChannelAsync(publishChannelOptions, ct);

        var props = new BasicProperties
        {
            Persistent = true,
            ContentType = "application/json",
            CorrelationId = correlationId,
            Headers = new Dictionary<string, object?>
            {
                ["x-retry-count"] = 0
            }
        };

        await channel.BasicPublishAsync(
            exchange: _options.Exchange,
            routingKey: routingKey,
            mandatory: true,
            basicProperties: props,
            body: bodyBytes,
            cancellationToken: ct);
    }

    private async Task EnsureTopologyAsync(IConnection conn, CancellationToken ct)
    {
        await using var ch = await conn.CreateChannelAsync(cancellationToken: ct);
        await DeclareExchangesAsync(ch, ct);

        await EnsureQueueWithRetryAndDlqAsync(conn, _options.RequestQueue, _options.RequestRetryQueue, _options.RequestDlq, _options.RequestRoutingKey, true, ct);
        await EnsureQueueWithRetryAndDlqAsync(conn, _options.ResultQueue, _options.ResultRetryQueue, _options.ResultDlq, _options.ResultRoutingKeyPattern, false, ct);
        await EnsureQueueWithRetryAndDlqAsync(conn, _options.PreprocessRequestQueue, _options.PreprocessRequestRetryQueue, _options.PreprocessRequestDlq, _options.PreprocessRequestRoutingKey, true, ct);
        await EnsureQueueWithRetryAndDlqAsync(conn, _options.PreprocessResultQueue, _options.PreprocessResultRetryQueue, _options.PreprocessResultDlq, _options.PreprocessResultRoutingKeyPattern, false, ct);
        await EnsureQueueWithRetryAndDlqAsync(conn, _options.TrainingRequestQueue, _options.TrainingRequestRetryQueue, _options.TrainingRequestDlq, _options.TrainingRequestRoutingKey, true, ct);
        await EnsureQueueWithRetryAndDlqAsync(conn, _options.TrainingResultQueue, _options.TrainingResultRetryQueue, _options.TrainingResultDlq, _options.TrainingResultRoutingKeyPattern, false, ct);
    }

    private async Task EnsureQueueWithRetryAndDlqAsync(
        IConnection conn,
        string queueName,
        string retryQueueName,
        string dlqName,
        string routingKey,
        bool preserveFixedRetryRoutingKey,
        CancellationToken ct)
    {
        await DeclareAndBindQueueSafeAsync(conn, dlqName, _options.DlxExchange, routingKey, null, ct);

        var retryArgs = new Dictionary<string, object?>
        {
            ["x-message-ttl"] = _options.RetryDelayMs,
            ["x-dead-letter-exchange"] = _options.Exchange
        };
        if (preserveFixedRetryRoutingKey)
        {
            retryArgs["x-dead-letter-routing-key"] = routingKey;
        }
        await DeclareAndBindQueueSafeAsync(conn, retryQueueName, _options.RetryExchange, routingKey, retryArgs, ct);

        var dlxArgs = new Dictionary<string, object?>
        {
            ["x-dead-letter-exchange"] = _options.DlxExchange
        };
        await DeclareAndBindQueueSafeAsync(conn, queueName, _options.Exchange, routingKey, dlxArgs, ct);
    }

    private async Task DeclareExchangesAsync(IChannel ch, CancellationToken ct)
    {
        await ch.ExchangeDeclareAsync(_options.Exchange, ExchangeType.Topic, durable: true, autoDelete: false, cancellationToken: ct);
        await ch.ExchangeDeclareAsync(_options.RetryExchange, ExchangeType.Topic, durable: true, autoDelete: false, cancellationToken: ct);
        await ch.ExchangeDeclareAsync(_options.DlxExchange, ExchangeType.Topic, durable: true, autoDelete: false, cancellationToken: ct);
    }

    private async Task DeclareAndBindQueueSafeAsync(
        IConnection conn,
        string queueName,
        string exchangeName,
        string routingKey,
        IDictionary<string, object?>? arguments,
        CancellationToken ct)
    {
        try
        {
            await using var ch = await conn.CreateChannelAsync(cancellationToken: ct);
            await ch.QueueDeclareAsync(queueName, durable: true, exclusive: false, autoDelete: false, arguments: arguments, cancellationToken: ct);
            await ch.QueueBindAsync(queueName, exchangeName, routingKey, cancellationToken: ct);
        }
        catch (OperationInterruptedException ex) when (ex.ShutdownReason?.ReplyCode == 406)
        {
            // Legacy queue without DLX/TTL arguments: safely upgrade only if empty.
            _logger.LogWarning(
                "Queue '{Queue}' exists with legacy arguments (406 PRECONDITION_FAILED); upgrading safely if empty...",
                queueName);
            await using var upgradeCh = await conn.CreateChannelAsync(cancellationToken: ct);
            await upgradeCh.QueueDeleteAsync(queueName, ifUnused: false, ifEmpty: true, cancellationToken: ct);
            await upgradeCh.QueueDeclareAsync(queueName, durable: true, exclusive: false, autoDelete: false, arguments: arguments, cancellationToken: ct);
            await upgradeCh.QueueBindAsync(queueName, exchangeName, routingKey, cancellationToken: ct);
        }
    }

    private async Task RunResultConsumerLoopAsync(
        string queueName,
        string retryQueueName,
        string dlqQueueName,
        Func<IConnection, IChannel, BasicDeliverEventArgs, CancellationToken, Task> handler,
        CancellationToken ct)
    {
        while (!ct.IsCancellationRequested)
        {
            try
            {
                var conn = await GetOrCreateConnectionAsync(ct);
                await EnsureTopologyAsync(conn, ct);

                await using var channel = await conn.CreateChannelAsync(cancellationToken: ct);
                await channel.BasicQosAsync(prefetchSize: 0, prefetchCount: 1, global: false, cancellationToken: ct);

                var consumerClosedTcs = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
                channel.ChannelShutdownAsync += (_, _) =>
                {
                    consumerClosedTcs.TrySetResult();
                    return Task.CompletedTask;
                };

                var consumer = new AsyncEventingBasicConsumer(channel);
                consumer.ReceivedAsync += async (_, ea) =>
                {
                    await handler(conn, channel, ea, ct);
                };

                await channel.BasicConsumeAsync(queueName, autoAck: false, consumer: consumer, cancellationToken: ct);
                _logger.LogInformation(
                    "RabbitMQ consumer bound queue '{Queue}' (retry='{RetryQueue}' [{RetryDelayMs}ms, max={MaxRetries}], dlq='{DlqQueue}')",
                    queueName,
                    retryQueueName,
                    _options.RetryDelayMs,
                    _options.MaxRetries,
                    dlqQueueName);

                using var reg = ct.Register(() => consumerClosedTcs.TrySetCanceled(ct));
                await consumerClosedTcs.Task;
            }
            catch (OperationCanceledException) when (ct.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "RabbitMQ consumer for '{Queue}' disconnected/waiting ({Message}); retrying in 5s", queueName, ex.Message);
                try
                {
                    await Task.Delay(TimeSpan.FromSeconds(5), ct);
                }
                catch (OperationCanceledException)
                {
                    break;
                }
            }
        }
    }

    private async Task HandlePreprocessResultDeliveryAsync(IConnection conn, IChannel channel, BasicDeliverEventArgs ea, CancellationToken ct)
    {
        var retryCount = GetRetryCount(ea.BasicProperties);
        try
        {
            var bodyBytes = ea.Body.ToArray();
            if (ea.RoutingKey == "preprocess.result.completed")
            {
                var evt = JsonSerializer.Deserialize<RabbitMqPreprocessCompletedMessage>(bodyBytes);
                if (evt == null || !Guid.TryParse(evt.SubmissionId, out var submissionId))
                {
                    throw new JsonException("Invalid submission_id in preprocess.result.completed.");
                }

                using var scope = _serviceProvider.CreateScope();
                var subRepo = scope.ServiceProvider.GetRequiredService<ISubmittedCaseRepository>();
                var unitOfWork = scope.ServiceProvider.GetRequiredService<IUnitOfWork>();
                var sub = await subRepo.GetByIdAsync(submissionId, ct);
                if (sub != null)
                {
                    sub.MarkPreprocessed(
                        $"buckets/{_options.TrainingBucket}/{evt.NpyImageS3Key.TrimStart('/')}",
                        $"buckets/{_options.TrainingBucket}/{evt.NpySegS3Key.TrimStart('/')}",
                        $"buckets/{_options.TrainingBucket}/{evt.NpyMetaS3Key.TrimStart('/')}",
                        evt.FlairFingerprint);
                    await subRepo.UpdateAsync(sub, ct);
                    await unitOfWork.SaveChangesAsync(ct);
                    _logger.LogInformation("Marked submission '{SubmissionId}' PREPROCESSED_NPY (fp={Fingerprint})", submissionId, evt.FlairFingerprint);
                }
                await channel.BasicAckAsync(ea.DeliveryTag, multiple: false, cancellationToken: ct);
                return;
            }

            if (ea.RoutingKey == "preprocess.result.failed")
            {
                var evt = JsonSerializer.Deserialize<RabbitMqPreprocessFailedMessage>(bodyBytes);
                if (evt != null && Guid.TryParse(evt.SubmissionId, out var submissionId))
                {
                    using var scope = _serviceProvider.CreateScope();
                    var subRepo = scope.ServiceProvider.GetRequiredService<ISubmittedCaseRepository>();
                    var unitOfWork = scope.ServiceProvider.GetRequiredService<IUnitOfWork>();
                    var sub = await subRepo.GetByIdAsync(submissionId, ct);
                    if (sub != null)
                    {
                        sub.MarkPreprocessFailed(evt.Error ?? "Preprocessing error in trainer.");
                        await subRepo.UpdateAsync(sub, ct);
                        await unitOfWork.SaveChangesAsync(ct);
                    }
                }
                await channel.BasicAckAsync(ea.DeliveryTag, multiple: false, cancellationToken: ct);
                return;
            }

            await channel.BasicAckAsync(ea.DeliveryTag, multiple: false, cancellationToken: ct);
        }
        catch (Exception ex)
        {
            var nextRetry = retryCount + 1;
            if (nextRetry <= _options.MaxRetries)
            {
                _logger.LogWarning(ex, "Transient error handling preprocess result (attempt {Retry}/{Max}); routing to retry.", nextRetry, _options.MaxRetries);
                await PublishResultToRetryAsync(conn, ea, nextRetry, ex.Message, ct);
                await channel.BasicAckAsync(ea.DeliveryTag, multiple: false, cancellationToken: ct);
            }
            else
            {
                _logger.LogError(ex, "Exhausted preprocess result retries; sending to DLQ '{Dlq}'.", _options.PreprocessResultDlq);
                await channel.BasicNackAsync(ea.DeliveryTag, multiple: false, requeue: false, cancellationToken: ct);
            }
        }
    }

    private async Task HandleTrainingResultDeliveryAsync(IConnection conn, IChannel channel, BasicDeliverEventArgs ea, CancellationToken ct)
    {
        var retryCount = GetRetryCount(ea.BasicProperties);
        try
        {
            var bodyBytes = ea.Body.ToArray();
            if (ea.RoutingKey == "training.result.completed")
            {
                var evt = JsonSerializer.Deserialize<RabbitMqTrainingCompletedMessage>(bodyBytes);
                if (evt == null || !Guid.TryParse(evt.ModelVersionId, out var mvId))
                {
                    throw new JsonException("Invalid model_version_id in training.result.completed.");
                }

                using var scope = _serviceProvider.CreateScope();
                var modelRepo = scope.ServiceProvider.GetRequiredService<IModelVersionRepository>();
                var subRepo = scope.ServiceProvider.GetRequiredService<ISubmittedCaseRepository>();
                var unitOfWork = scope.ServiceProvider.GetRequiredService<IUnitOfWork>();

                var mv = await modelRepo.GetByIdAsync(mvId, ct);
                if (mv != null)
                {
                    if (evt.GatePassed)
                    {
                        await modelRepo.DeactivateAllExceptAsync(mv.Id, ct);
                        mv.MarkActive(
                            evt.WeightsS3Key,
                            evt.CalibrationS3Key,
                            evt.ManifestS3Key,
                            evt.DiceWt,
                            evt.DiceTc,
                            evt.DiceEt,
                            evt.DiceMean,
                            evt.CoverageWt,
                            evt.CoverageTc,
                            evt.CoverageEt,
                            evt.CalibrationFactors != null ? JsonSerializer.Serialize(evt.CalibrationFactors) : null,
                            evt.WiseFtLambda,
                            evt.NewCasesCount,
                            evt.ReplayCasesCount,
                            evt.GateReason);

                        var usedIds = (evt.UsedSubmissionIds ?? new List<string>())
                            .Select(x => Guid.TryParse(x, out var g) ? g : Guid.Empty)
                            .Where(g => g != Guid.Empty)
                            .ToList();
                        var trainedSubs = await subRepo.GetByIdsAsync(usedIds, ct);
                        foreach (var sub in trainedSubs)
                        {
                            sub.MarkTrained(mv.Id);
                            await subRepo.UpdateAsync(sub, ct);
                        }

                        await modelRepo.UpdateAsync(mv, ct);
                        await unitOfWork.SaveChangesAsync(ct);

                        // Trigger atomic hot-reload across all inference workers!
                        var reloadMsg = new RabbitMqModelReloadMessage
                        {
                            ModelVersionId = mv.Id.ToString(),
                            Version = mv.Version,
                            WeightsS3Bucket = _options.ModelsBucket,
                            WeightsS3Key = mv.WeightsS3Key,
                            CalibrationS3Bucket = _options.ModelsBucket,
                            CalibrationS3Key = mv.CalibrationS3Key
                        };
                        await PublishJsonMessageAsync(_options.ModelReloadRoutingKey, reloadMsg, mv.Id.ToString("N"), ct);
                        _logger.LogInformation(
                            "Activated new ModelVersion '{Version}' (Mean Dice={MeanDice:F4}, lambda={Lambda}) and broadcast '{ReloadKey}'",
                            mv.Version,
                            mv.DiceMean ?? 0.0,
                            mv.WiseFtLambda ?? 0.0,
                            _options.ModelReloadRoutingKey);
                    }
                    else
                    {
                        mv.MarkGateRejected(
                            evt.DiceWt,
                            evt.DiceTc,
                            evt.DiceEt,
                            evt.DiceMean,
                            evt.CoverageWt,
                            evt.CoverageTc,
                            evt.CoverageEt,
                            evt.WiseFtLambda,
                            evt.GateReason ?? "Golden Validation Regression Gate rejected candidate model.");
                        await modelRepo.UpdateAsync(mv, ct);
                        await unitOfWork.SaveChangesAsync(ct);
                        _logger.LogWarning("ModelVersion '{Version}' rejected by Regression Gate: {Reason}", mv.Version, mv.ErrorMessage);
                    }
                }

                await channel.BasicAckAsync(ea.DeliveryTag, multiple: false, cancellationToken: ct);
                return;
            }

            if (ea.RoutingKey == "training.result.failed")
            {
                var evt = JsonSerializer.Deserialize<RabbitMqTrainingFailedMessage>(bodyBytes);
                if (evt != null && Guid.TryParse(evt.ModelVersionId, out var mvId))
                {
                    using var scope = _serviceProvider.CreateScope();
                    var modelRepo = scope.ServiceProvider.GetRequiredService<IModelVersionRepository>();
                    var unitOfWork = scope.ServiceProvider.GetRequiredService<IUnitOfWork>();
                    var mv = await modelRepo.GetByIdAsync(mvId, ct);
                    if (mv != null)
                    {
                        mv.MarkFailed(evt.Error ?? "Trainer failed.");
                        await modelRepo.UpdateAsync(mv, ct);
                        await unitOfWork.SaveChangesAsync(ct);
                    }
                }
                await channel.BasicAckAsync(ea.DeliveryTag, multiple: false, cancellationToken: ct);
                return;
            }

            await channel.BasicAckAsync(ea.DeliveryTag, multiple: false, cancellationToken: ct);
        }
        catch (Exception ex)
        {
            var nextRetry = retryCount + 1;
            if (nextRetry <= _options.MaxRetries)
            {
                _logger.LogWarning(ex, "Transient error handling training result (attempt {Retry}/{Max}); routing to retry.", nextRetry, _options.MaxRetries);
                await PublishResultToRetryAsync(conn, ea, nextRetry, ex.Message, ct);
                await channel.BasicAckAsync(ea.DeliveryTag, multiple: false, cancellationToken: ct);
            }
            else
            {
                _logger.LogError(ex, "Exhausted training result retries; sending to DLQ '{Dlq}'.", _options.TrainingResultDlq);
                await channel.BasicNackAsync(ea.DeliveryTag, multiple: false, requeue: false, cancellationToken: ct);
            }
        }
    }

    private async Task HandleResultDeliveryAsync(IConnection conn, IChannel channel, BasicDeliverEventArgs ea, CancellationToken ct)
    {
        var retryCount = GetRetryCount(ea.BasicProperties);
        Guid? caseId = null;

        try
        {
            var bodyBytes = ea.Body.ToArray();
            switch (ea.RoutingKey)
            {
                case "inference.result.progress":
                {
                    var evt = JsonSerializer.Deserialize<RabbitMqProgressMessage>(bodyBytes);
                    if (evt != null && Guid.TryParse(evt.CaseId, out var parsedCaseId))
                    {
                        PublishStageEvent(
                            parsedCaseId,
                            evt.Stage ?? "inference_processing",
                            evt.Message ?? "Đang chạy phân đoạn UQ...");
                    }
                    await channel.BasicAckAsync(ea.DeliveryTag, multiple: false, cancellationToken: ct);
                    return;
                }

                case "inference.result.failed":
                {
                    var evt = JsonSerializer.Deserialize<RabbitMqFailedMessage>(bodyBytes);
                    if (evt != null && Guid.TryParse(evt.CaseId, out var parsedCaseId))
                    {
                        PublishErrorEvent(parsedCaseId, $"Lỗi xử lý AI từ worker: {evt.Error ?? "Unknown worker error"}");
                    }
                    await channel.BasicAckAsync(ea.DeliveryTag, multiple: false, cancellationToken: ct);
                    return;
                }

                case "inference.result.completed":
                {
                    RabbitMqCompletedMessage? evt;
                    Guid parsedCaseId;
                    try
                    {
                        evt = JsonSerializer.Deserialize<RabbitMqCompletedMessage>(bodyBytes);
                        if (evt == null || !Guid.TryParse(evt.CaseId, out parsedCaseId))
                        {
                            throw new JsonException($"Invalid or missing case_id in completed payload.");
                        }
                    }
                    catch (JsonException jsonEx)
                    {
                        _logger.LogError(jsonEx, "Malformed inference.result.completed payload; dead-lettering straight to DLQ '{Dlq}'", _options.ResultDlq);
                        await channel.BasicNackAsync(ea.DeliveryTag, multiple: false, requeue: false, cancellationToken: ct);
                        return;
                    }

                    caseId = parsedCaseId;
                    await PersistCompletedInferenceAsync(parsedCaseId, evt, ct);
                    await channel.BasicAckAsync(ea.DeliveryTag, multiple: false, cancellationToken: ct);
                    return;
                }

                default:
                    _logger.LogWarning("Ignoring unknown RabbitMQ result routing key '{RoutingKey}'", ea.RoutingKey);
                    await channel.BasicAckAsync(ea.DeliveryTag, multiple: false, cancellationToken: ct);
                    return;
            }
        }
        catch (Exception ex)
        {
            var nextRetry = retryCount + 1;
            if (nextRetry <= _options.MaxRetries)
            {
                _logger.LogWarning(
                    ex,
                    "Transient error handling routingKey='{RoutingKey}' case='{CaseId}' (attempt {Retry}/{Max}); routing to '{RetryQueue}' for {DelayMs}ms.",
                    ea.RoutingKey,
                    caseId,
                    nextRetry,
                    _options.MaxRetries,
                    _options.ResultRetryQueue,
                    _options.RetryDelayMs);

                if (caseId.HasValue)
                {
                    PublishStageEvent(
                        caseId.Value,
                        "saving_masks",
                        $"Đang thử lại lưu kết quả phân đoạn vào hệ thống (lần {nextRetry}/{_options.MaxRetries})...");
                }

                try
                {
                    await PublishResultToRetryAsync(conn, ea, nextRetry, ex.Message, ct);
                    await channel.BasicAckAsync(ea.DeliveryTag, multiple: false, cancellationToken: ct);
                    return;
                }
                catch (Exception retryEx)
                {
                    _logger.LogError(retryEx, "Failed forwarding result delivery to retry queue; dead-lettering to DLQ.");
                }
            }
            else
            {
                _logger.LogError(
                    ex,
                    "Exhausted {MaxRetries} result retries for routingKey='{RoutingKey}' case='{CaseId}'; dead-lettering to DLQ '{Dlq}'.",
                    _options.MaxRetries,
                    ea.RoutingKey,
                    caseId,
                    _options.ResultDlq);
            }

            if (caseId.HasValue)
            {
                PublishErrorEvent(caseId.Value, $"Lỗi lưu kết quả AI sau {_options.MaxRetries} lần thử lại (đã chuyển DLQ): {ex.Message}");
            }

            try
            {
                await channel.BasicNackAsync(ea.DeliveryTag, multiple: false, requeue: false, cancellationToken: ct);
            }
            catch (Exception nackEx)
            {
                _logger.LogDebug(nackEx, "Failed nacking RabbitMQ result message to DLQ");
            }
        }
    }

    private async Task PublishResultToRetryAsync(
        IConnection conn,
        BasicDeliverEventArgs ea,
        int nextRetry,
        string errorMessage,
        CancellationToken ct)
    {
        var publishChannelOptions = new CreateChannelOptions(
            publisherConfirmationsEnabled: true,
            publisherConfirmationTrackingEnabled: true);
        await using var pubCh = await conn.CreateChannelAsync(publishChannelOptions, ct);

        var headers = new Dictionary<string, object?>();
        if (ea.BasicProperties?.Headers is not null)
        {
            foreach (var kv in ea.BasicProperties.Headers)
            {
                headers[kv.Key] = kv.Value;
            }
        }
        headers["x-retry-count"] = nextRetry;
        headers["x-last-error"] = errorMessage.Length > 500 ? errorMessage[..500] : errorMessage;

        var props = new BasicProperties
        {
            Persistent = true,
            ContentType = ea.BasicProperties?.ContentType ?? "application/json",
            CorrelationId = ea.BasicProperties?.CorrelationId,
            Headers = headers
        };

        await pubCh.BasicPublishAsync(
            exchange: _options.RetryExchange,
            routingKey: ea.RoutingKey,
            mandatory: true,
            basicProperties: props,
            body: ea.Body,
            cancellationToken: ct);
    }

    private static int GetRetryCount(IReadOnlyBasicProperties? props)
    {
        if (props?.Headers is null || !props.Headers.TryGetValue("x-retry-count", out var raw) || raw is null)
        {
            return 0;
        }

        try
        {
            return Math.Max(0, Convert.ToInt32(raw));
        }
        catch
        {
            return 0;
        }
    }

    private async Task PersistCompletedInferenceAsync(Guid caseId, RabbitMqCompletedMessage msg, CancellationToken ct)
    {
        using var scope = _serviceProvider.CreateScope();
        var caseRepo = scope.ServiceProvider.GetRequiredService<ICaseRepository>();
        var storage = scope.ServiceProvider.GetRequiredService<IStorageService>();
        var broadcaster = scope.ServiceProvider.GetRequiredService<ICaseEventBroadcaster>();
        var unitOfWork = scope.ServiceProvider.GetRequiredService<IUnitOfWork>();

        var tumorCase = await caseRepo.GetByIdWithFullTreeAsync(caseId, ct);
        if (tumorCase == null || tumorCase.Scan == null)
        {
            _logger.LogWarning("Completed inference ignored: Case or MRI scan '{CaseId}' not found.", caseId);
            return;
        }

        if (msg.Response == null || msg.MasksB64 == null ||
            string.IsNullOrWhiteSpace(msg.MasksB64.P05NiiGzB64) ||
            string.IsNullOrWhiteSpace(msg.MasksB64.P50NiiGzB64) ||
            string.IsNullOrWhiteSpace(msg.MasksB64.P95NiiGzB64))
        {
            throw new InvalidOperationException("Completed message is missing mask payloads or metrics response.");
        }

        broadcaster.Publish(caseId, "saving_masks", new
        {
            message = "Đang lưu trữ mặt nạ phân đoạn P05, P50, P95 vào SeaweedFS..."
        });

        var p05Task = RabbitMqPayloadCodec.SaveBase64MaskAsync(storage, $"cases/{caseId}/masks/p05.nii.gz", msg.MasksB64.P05NiiGzB64, ct);
        var p50Task = RabbitMqPayloadCodec.SaveBase64MaskAsync(storage, $"cases/{caseId}/masks/p50.nii.gz", msg.MasksB64.P50NiiGzB64, ct);
        var p95Task = RabbitMqPayloadCodec.SaveBase64MaskAsync(storage, $"cases/{caseId}/masks/p95.nii.gz", msg.MasksB64.P95NiiGzB64, ct);
        await Task.WhenAll(p05Task, p50Task, p95Task);

        var p05Path = await p05Task;
        var p50Path = await p50Task;
        var p95Path = await p95Task;

        var metricsJson = JsonSerializer.Serialize(new
        {
            model_version = msg.Response.ModelVersion,
            volumes_cm3 = msg.Response.VolumesCm3,
            calibration_factors = msg.Response.CalibrationFactors
        });

        var durationMs = Math.Max(msg.ExecutionDurationMs, 1);
        var taskId = string.IsNullOrWhiteSpace(msg.Response.TaskId) ? Guid.NewGuid().ToString("N") : msg.Response.TaskId;

        if (tumorCase.Scan.Inference == null)
        {
            var inference = new AiInference(
                tumorCase.Scan.Id,
                taskId,
                "COMPLETED",
                p05Path,
                p50Path,
                p95Path,
                metricsJson,
                durationMs);

            await caseRepo.AddInferenceAsync(inference, ct);
            tumorCase.Scan.AttachInference(inference);
        }
        else
        {
            tumorCase.Scan.Inference.UpdateResults(
                p05Path,
                p50Path,
                p95Path,
                metricsJson,
                durationMs);
        }

        tumorCase.MarkReviewed();
        await unitOfWork.SaveChangesAsync(ct);

        broadcaster.Publish(caseId, "completed", new
        {
            status = "REVIEWED",
            taskId,
            durationMs,
            message = "Đã hoàn tất phân đoạn khối u và định lượng thể tích UQ!"
        });

        _logger.LogInformation(
            "Saved RabbitMQ AI inference results for case '{CaseId}' (task={TaskId}, {Duration}ms)",
            caseId,
            taskId,
            durationMs);
    }

    private void PublishStageEvent(Guid caseId, string eventType, string message)
    {
        using var scope = _serviceProvider.CreateScope();
        var broadcaster = scope.ServiceProvider.GetRequiredService<ICaseEventBroadcaster>();
        broadcaster.Publish(caseId, eventType, new { message });
    }

    private void PublishErrorEvent(Guid caseId, string message)
        => PublishStageEvent(caseId, "error", message);
}
