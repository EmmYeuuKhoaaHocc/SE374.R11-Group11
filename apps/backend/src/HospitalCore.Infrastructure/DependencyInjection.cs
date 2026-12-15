using HospitalCore.Application.Common.Interfaces.External;
using HospitalCore.Application.Common.Interfaces.Repositories;
using HospitalCore.Application.Common.Interfaces.Security;
using HospitalCore.Application.Common.Interfaces.Storage;
using HospitalCore.Infrastructure.ExternalServices;
using HospitalCore.Infrastructure.Persistence;
using HospitalCore.Infrastructure.Persistence.Repositories;
using HospitalCore.Infrastructure.Security;
using HospitalCore.Infrastructure.Storage;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace HospitalCore.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        // 1. PostgreSQL Database & EF Core
        var dbConnectionString = configuration.GetConnectionString("DefaultConnection")
            ?? "Host=localhost;Port=5432;Database=neuroscan_db;Username=postgres;Password=postgres";

        services.AddDbContext<HospitalDbContext>(options =>
        {
            options.UseNpgsql(dbConnectionString, npgsqlOptions =>
            {
                npgsqlOptions.MigrationsAssembly(typeof(HospitalDbContext).Assembly.FullName);
            });
        });

        // 2. Unit of Work & Repositories
        services.AddScoped<IUnitOfWork, UnitOfWork>();
        services.AddScoped<IHospitalRepository, HospitalRepository>();
        services.AddScoped<IUserRepository, UserRepository>();
        services.AddScoped<IPatientRepository, PatientRepository>();
        services.AddScoped<ICaseRepository, CaseRepository>();
        services.AddScoped<ISubmittedCaseRepository, SubmittedCaseRepository>();
        services.AddScoped<IModelVersionRepository, ModelVersionRepository>();
        services.AddScoped<IReviewerSelectionService, ReviewerSelectionService>();

        // 3. Session Vault (Redis with in-memory fallback for local dev)
        var redisConnectionString = configuration.GetConnectionString("Redis");
        if (!string.IsNullOrWhiteSpace(redisConnectionString))
        {
            services.AddStackExchangeRedisCache(options =>
            {
                options.Configuration = redisConnectionString;
                options.InstanceName = "NeuroScan_";
            });
        }
        else
        {
            services.AddDistributedMemoryCache();
        }

        services.AddScoped<ISessionManager, DistributedSessionManager>();

        // 4. Security & Context
        services.AddHttpContextAccessor();
        services.AddScoped<ICurrentUserContext, CurrentUserContext>();

        // 5. Storage Service (SeaweedFS Object/Blob Store or Local Disk Fallback)
        var storageProvider = configuration["Storage:Provider"] ?? "SeaweedFS";
        if (storageProvider.Equals("SeaweedFS", StringComparison.OrdinalIgnoreCase))
        {
            services.AddHttpClient<IStorageService, SeaweedFsStorageService>((sp, client) =>
            {
                var config = sp.GetRequiredService<IConfiguration>();
                var filerUrl = (config["Storage:SeaweedFs:FilerUrl"] ?? "http://localhost:8888").TrimEnd('/');
                client.BaseAddress = new Uri(filerUrl + "/");
                client.Timeout = TimeSpan.FromMinutes(10); // Streaming large NIfTI scans
            });
        }
        else
        {
            services.AddScoped<IStorageService, LocalDiskStorageService>();
        }

        // 6. External HTTP Clients
        services.AddHttpClient<IVneidAuthClient, VneidAuthClient>(client =>
        {
            client.Timeout = TimeSpan.FromSeconds(30);
        });

        services.AddHttpClient<IMockGovCitizenClient, MockGovCitizenClient>(client =>
        {
            client.Timeout = TimeSpan.FromSeconds(30);
        });

        // 7. Notifications & Real-time SSE
        services.AddSingleton<HospitalCore.Application.Common.Interfaces.Notifications.ICaseEventBroadcaster, HospitalCore.Infrastructure.Notifications.CaseEventBroadcaster>();

        // 8. Asynchronous RabbitMQ Inference Pipeline Service
        services.Configure<HospitalCore.Infrastructure.Inference.RabbitMqOptions>(
            configuration.GetSection(HospitalCore.Infrastructure.Inference.RabbitMqOptions.SectionName));
        services.AddSingleton<HospitalCore.Infrastructure.Inference.RabbitMqInferencePipelineService>();
        services.AddSingleton<HospitalCore.Application.Common.Interfaces.Inference.IInferencePipelineService>(
            sp => sp.GetRequiredService<HospitalCore.Infrastructure.Inference.RabbitMqInferencePipelineService>());
        services.AddHostedService(
            sp => sp.GetRequiredService<HospitalCore.Infrastructure.Inference.RabbitMqInferencePipelineService>());
        services.AddHostedService<HospitalCore.Infrastructure.Inference.DailyContinualTrainingScheduler>();

        return services;
    }
}

