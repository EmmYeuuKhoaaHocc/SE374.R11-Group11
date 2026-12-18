using HospitalCore.Application.Common.Interfaces.Inference;
using HospitalCore.Application.Common.Interfaces.Repositories;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace HospitalCore.Infrastructure.Inference;

/// <summary>
/// Daily 00:00 continual learning scheduler:
/// Checks if at least 50 newly accepted & preprocessed hospital .npy cases are ready for training,
/// and if so, triggers continual WiSE-FT training on the RabbitMQ AI Trainer.
/// </summary>
public sealed class DailyContinualTrainingScheduler : BackgroundService
{
    private readonly IServiceProvider _serviceProvider;
    private readonly RabbitMqOptions _options;
    private readonly ILogger<DailyContinualTrainingScheduler> _logger;
    private DateOnly? _lastTriggeredDate;

    public DailyContinualTrainingScheduler(
        IServiceProvider serviceProvider,
        IOptions<RabbitMqOptions> options,
        ILogger<DailyContinualTrainingScheduler> logger)
    {
        _serviceProvider = serviceProvider;
        _options = options.Value;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation(
            "DailyContinualTrainingScheduler initialized (daily trigger at 00:00 local time, threshold={Threshold} cases).",
            _options.TrainingBatchThreshold);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await Task.Delay(TimeSpan.FromSeconds(30), stoppingToken);

                var nowLocal = DateTimeOffset.Now;
                var today = DateOnly.FromDateTime(nowLocal.DateTime);

                if (nowLocal.Hour == 0 && nowLocal.Minute < 10 && _lastTriggeredDate != today)
                {
                    _lastTriggeredDate = today;
                    await TryTriggerDailyBatchAsync(today, stoppingToken);
                }
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Error in DailyContinualTrainingScheduler tick");
            }
        }
    }

    private async Task TryTriggerDailyBatchAsync(DateOnly date, CancellationToken ct)
    {
        using var scope = _serviceProvider.CreateScope();
        var subRepo = scope.ServiceProvider.GetRequiredService<ISubmittedCaseRepository>();
        var modelRepo = scope.ServiceProvider.GetRequiredService<IModelVersionRepository>();
        var pipeline = scope.ServiceProvider.GetRequiredService<IInferencePipelineService>();

        if (await modelRepo.HasTrainingInProgressAsync(ct))
        {
            _logger.LogInformation("Skipping 00:00 continual training check on {Date}: training already in progress.", date);
            return;
        }

        var readyCount = await subRepo.CountReadyForTrainingAsync(ct);
        if (readyCount < _options.TrainingBatchThreshold)
        {
            _logger.LogInformation(
                "00:00 continual training check on {Date}: {ReadyCount}/{Threshold} new hospital .npy cases ready; skipping.",
                date,
                readyCount,
                _options.TrainingBatchThreshold);
            return;
        }

        _logger.LogInformation(
            "00:00 continual training threshold met ({ReadyCount} >= {Threshold}); triggering training...",
            readyCount,
            _options.TrainingBatchThreshold);

        await pipeline.TriggerTrainingAsync(
            force: false,
            reason: $"Scheduled daily 00:00 batch ({date:yyyy-MM-dd}, {readyCount} new cases)",
            ct);
    }
}
