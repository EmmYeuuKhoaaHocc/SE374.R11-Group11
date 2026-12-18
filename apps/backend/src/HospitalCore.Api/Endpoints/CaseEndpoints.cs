using System.Text.Json;
using HospitalCore.Application.Common.Interfaces.Inference;
using HospitalCore.Application.Common.Interfaces.Notifications;
using HospitalCore.Application.Common.Interfaces.Repositories;
using HospitalCore.Application.Common.Interfaces.Storage;
using HospitalCore.Application.Common.Mediator;
using HospitalCore.Application.Features.Cases.CreateCase;
using HospitalCore.Application.Features.Cases.FinalizeCase;
using HospitalCore.Application.Features.Cases.GetCaseDetail;
using HospitalCore.Application.Features.Cases.GetDoctorCases;
using HospitalCore.Application.Features.Cases.UploadScans;
using Microsoft.AspNetCore.Mvc;

namespace HospitalCore.Api.Endpoints;

public record FinalizeCaseRequest(string DiagnosticConclusion);

public class CaseEndpoints : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/cases").WithTags("Clinical Cases");

        // 1. Get Doctor's Cases (Clinician Dashboard)
        group.MapGet("/", async (
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20,
            IMediator mediator = null!,
            HttpContext context = null!) =>
        {
            if (context.User?.Identity?.IsAuthenticated != true)
            {
                return Results.Unauthorized();
            }

            var cases = await mediator.Send(new GetDoctorCasesQuery(page, pageSize));
            return Results.Ok(new
            {
                items = cases,
                page,
                pageSize
            });
        });

        // 2. Create Clinical Case (CCCD lookup with C06 Mock VNeID)
        group.MapPost("/", async (
            [FromBody] CreateCaseCommand command,
            IMediator mediator,
            HttpContext context) =>
        {
            if (context.User?.Identity?.IsAuthenticated != true)
            {
                return Results.Unauthorized();
            }

            var result = await mediator.Send(command);
            return Results.Created($"/api/v1/cases/{result.CaseId}", result);
        });

        // 3. Get Full Case Detail
        group.MapGet("/{id:guid}", async (Guid id, IMediator mediator, HttpContext context) =>
        {
            if (context.User?.Identity?.IsAuthenticated != true)
            {
                return Results.Unauthorized();
            }

            var caseDetail = await mediator.Send(new GetCaseDetailQuery(id));
            return Results.Ok(caseDetail);
        });

        // 4. Upload 4-sequence MRI Scans (FLAIR, T1, T1ce, T2)
        group.MapPost("/{id:guid}/scans", async (
            Guid id,
            HttpRequest request,
            IMediator mediator,
            HttpContext context) =>
        {
            if (context.User?.Identity?.IsAuthenticated != true)
            {
                return Results.Unauthorized();
            }

            var maxBodyFeature = context.Features.Get<Microsoft.AspNetCore.Http.Features.IHttpMaxRequestBodySizeFeature>();
            if (maxBodyFeature is { IsReadOnly: false })
            {
                maxBodyFeature.MaxRequestBodySize = 524_288_000;
            }

            if (!request.HasFormContentType)
            {
                return Results.BadRequest(new { error = "invalid_content_type", message = "Request must be multipart/form-data." });
            }

            var form = await request.ReadFormAsync();
            var flair = form.Files["flair"] ?? form.Files.GetFile("flair");
            var t1 = form.Files["t1"] ?? form.Files.GetFile("t1");
            var t1ce = form.Files["t1ce"] ?? form.Files.GetFile("t1ce");
            var t2 = form.Files["t2"] ?? form.Files.GetFile("t2");

            if (flair == null || t1 == null || t1ce == null || t2 == null)
            {
                return Results.BadRequest(new
                {
                    error = "missing_scans",
                    message = "Tất cả 4 chuỗi MRI (FLAIR, T1, T1ce, T2) đều bắt buộc phải được tải lên."
                });
            }

            await using var flairStream = flair.OpenReadStream();
            await using var t1Stream = t1.OpenReadStream();
            await using var t1ceStream = t1ce.OpenReadStream();
            await using var t2Stream = t2.OpenReadStream();

            var command = new UploadScansCommand(
                id,
                flairStream,
                flair.FileName,
                t1Stream,
                t1.FileName,
                t1ceStream,
                t1ce.FileName,
                t2Stream,
                t2.FileName);

            var uploadResult = await mediator.Send(command);
            return Results.Ok(uploadResult);
        }).DisableAntiforgery().WithMetadata(new RequestSizeLimitAttribute(524_288_000));

        // 4b. Re-trigger asynchronous AI inference for an existing case that already has scans
        group.MapPost("/{id:guid}/inference", async (
            Guid id,
            ICaseRepository caseRepo,
            IInferencePipelineService inferencePipeline,
            IUnitOfWork unitOfWork,
            HttpContext context,
            CancellationToken ct) =>
        {
            if (context.User?.Identity?.IsAuthenticated != true)
            {
                return Results.Unauthorized();
            }

            var tumorCase = await caseRepo.GetByIdWithFullTreeAsync(id, ct);
            if (tumorCase == null || tumorCase.Scan == null)
            {
                return Results.NotFound(new { error = "case_or_scan_not_found" });
            }

            tumorCase.MarkInferencePending();
            await unitOfWork.SaveChangesAsync(ct);
            inferencePipeline.EnqueueInference(tumorCase.Id);

            return Results.Accepted($"/api/v1/cases/{id}", new { caseId = id, status = "INFERENCE_PENDING" });
        });

        // 5. Server-Sent Events (SSE) Live Inference Progress Channel
        group.MapGet("/{id:guid}/events", async (
            Guid id,
            ICaseEventBroadcaster broadcaster,
            HttpContext context,
            CancellationToken ct) =>
        {
            context.Response.Headers.ContentType = "text/event-stream";
            context.Response.Headers.CacheControl = "no-cache";
            context.Response.Headers.Connection = "keep-alive";

            try
            {
                // Send initial ping event
                var ping = $"event: ping\ndata: {{\"timestamp\":\"{DateTimeOffset.UtcNow:O}\"}}\n\n";
                await context.Response.WriteAsync(ping, ct);
                await context.Response.Body.FlushAsync(ct);

                await foreach (var evt in broadcaster.SubscribeAsync(id, ct))
                {
                    var payload = JsonSerializer.Serialize(evt.Data);
                    var sseMessage = $"event: {evt.EventType}\ndata: {payload}\n\n";
                    await context.Response.WriteAsync(sseMessage, ct);
                    await context.Response.Body.FlushAsync(ct);

                    if (evt.EventType is "completed" or "error")
                    {
                        break;
                    }
                }
            }
            catch (OperationCanceledException)
            {
                // Normal client disconnect from SSE
            }
        });

        // 6. Secure BFF Medical File Streaming (for NiiVue 2D/3D Viewer)
        group.MapGet("/{id:guid}/files/{fileType}", async (
            Guid id,
            string fileType,
            ICaseRepository caseRepo,
            IStorageService storage,
            IWebHostEnvironment env,
            HttpContext context,
            CancellationToken ct) =>
        {
            if (!env.IsDevelopment() && context.User?.Identity?.IsAuthenticated != true)
            {
                return Results.Unauthorized();
            }

            var cleanType = fileType
                .Replace(".nii.gz", "", StringComparison.OrdinalIgnoreCase)
                .Replace(".nii", "", StringComparison.OrdinalIgnoreCase)
                .Trim()
                .ToLowerInvariant();

            var tumorCase = await caseRepo.GetByIdWithFullTreeAsync(id, ct);
            if (tumorCase == null || tumorCase.Scan == null)
            {
                return Results.NotFound(new { error = "case_or_scan_not_found" });
            }

            string? targetPath = cleanType switch
            {
                "flair" => tumorCase.Scan.FlairPath,
                "t1" => tumorCase.Scan.T1Path,
                "t1ce" => tumorCase.Scan.T1cePath,
                "t2" => tumorCase.Scan.T2Path,
                "p05" => tumorCase.Scan.Inference?.P05MaskPath,
                "p50" => tumorCase.Scan.Inference?.P50MaskPath,
                "p95" => tumorCase.Scan.Inference?.P95MaskPath,
                _ => null
            };

            if (string.IsNullOrWhiteSpace(targetPath))
            {
                return Results.NotFound(new { error = "file_not_found", message = $"Loại file '{cleanType}' chưa khả dụng cho ca bệnh này." });
            }

            var stream = await storage.OpenReadStreamAsync(targetPath, ct);
            return Results.Stream(
                stream,
                contentType: "application/gzip",
                fileDownloadName: $"{cleanType}.nii.gz",
                enableRangeProcessing: true);
        });

        // 7. Finalize Diagnosis with Doctor CCHN Digital Stamp
        group.MapPost("/{id:guid}/finalize", async (
            Guid id,
            [FromBody] FinalizeCaseRequest request,
            IMediator mediator,
            HttpContext context) =>
        {
            if (context.User?.Identity?.IsAuthenticated != true)
            {
                return Results.Unauthorized();
            }

            if (string.IsNullOrWhiteSpace(request.DiagnosticConclusion))
            {
                return Results.BadRequest(new { error = "missing_conclusion", message = "Kết luận chẩn đoán không được để trống." });
            }

            var command = new FinalizeCaseCommand(id, request.DiagnosticConclusion);
            var success = await mediator.Send(command);
            return Results.Ok(new { success });
        });
    }
}
