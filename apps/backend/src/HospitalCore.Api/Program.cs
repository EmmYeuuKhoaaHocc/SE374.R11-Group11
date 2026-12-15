using HospitalCore.Api.Endpoints;
using HospitalCore.Api.Middleware;
using HospitalCore.Application;
using HospitalCore.Domain.Entities;
using HospitalCore.Infrastructure;
using HospitalCore.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

// Configure Kestrel and Form Limits for Large 3D NIfTI MRI Volumes (Up to 500 MB)
builder.WebHost.ConfigureKestrel(options =>
{
    options.Limits.MaxRequestBodySize = 524_288_000; // 500 MB
});

builder.Services.Configure<Microsoft.AspNetCore.Http.Features.FormOptions>(options =>
{
    options.ValueLengthLimit = int.MaxValue;
    options.MultipartBodyLengthLimit = 524_288_000; // 500 MB
    options.MultipartHeadersLengthLimit = int.MaxValue;
});

// 1. Add Application and Infrastructure Services (Clean Architecture)
builder.Services.AddApplication();
builder.Services.AddInfrastructure(builder.Configuration);

// 2. Configure CORS for Frontend Integration
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowFrontend", policy =>
    {
        policy.WithOrigins("http://localhost:3000", "http://localhost:5173", "http://127.0.0.1:3000", "http://127.0.0.1:5173")
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
});

var app = builder.Build();

// 3. Configure HTTP Request Pipeline
app.UseMiddleware<GlobalExceptionHandlingMiddleware>();
app.UseCors("AllowFrontend");
app.UseMiddleware<SessionAuthenticationMiddleware>();

// 4. Map Minimal API Endpoints automatically
var endpointTypes = typeof(Program).Assembly.GetTypes()
    .Where(t => typeof(IEndpoint).IsAssignableFrom(t) && !t.IsInterface && !t.IsAbstract);

foreach (var type in endpointTypes)
{
    var endpoint = (IEndpoint)Activator.CreateInstance(type)!;
    endpoint.MapEndpoint(app);
}

// 5. Health Check & Root Ping
app.MapGet("/", () => Results.Ok(new
{
    service = "HospitalCore.Api",
    version = "1.0.0-net10",
    status = "Healthy",
    architecture = "Clean Architecture Monolith (BFF + Clinical Core)",
    timestamp = DateTimeOffset.UtcNow
})).WithTags("Health");

// 6. Database Initialization & Essential Seeding for Development
try
{
    using var scope = app.Services.CreateScope();
    var dbContext = scope.ServiceProvider.GetRequiredService<HospitalDbContext>();
    var logger = scope.ServiceProvider.GetRequiredService<ILogger<Program>>();

    // Attempt to apply migrations in PostgreSQL
    if (dbContext.Database.CanConnect())
    {
        // If database was previously populated with EnsureCreated(), baseline the initial migration
        const string baselineSql = """
            DO $$
            BEGIN
                IF EXISTS (
                    SELECT 1 FROM information_schema.tables 
                    WHERE table_schema = 'public' AND table_name = 'hospitals'
                ) THEN
                    CREATE TABLE IF NOT EXISTS "__EFMigrationsHistory" (
                        "MigrationId" character varying(150) NOT NULL,
                        "ProductVersion" character varying(32) NOT NULL,
                        CONSTRAINT "PK___EFMigrationsHistory" PRIMARY KEY ("MigrationId")
                    );
                    INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
                    VALUES ('20261109080106_InitialCreate', '10.0.12')
                    ON CONFLICT ("MigrationId") DO NOTHING;
                END IF;
            END $$;
            """;

        dbContext.Database.ExecuteSqlRaw(baselineSql);

        logger.LogInformation("Database connected. Applying EF Core migrations...");
        dbContext.Database.Migrate();

    }
    else
    {
        logger.LogWarning("PostgreSQL database is currently offline or unreachable. Skipping automatic schema creation.");
    }
}
catch (Exception ex)
{
    var logger = app.Services.GetRequiredService<ILogger<Program>>();
    logger.LogWarning(ex, "Could not initialize database on startup. Ensure PostgreSQL container is running.");
}

app.Run();
