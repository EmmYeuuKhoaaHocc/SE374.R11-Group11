using HospitalCore.Application.Common.Exceptions;
using HospitalCore.Application.Common.Interfaces.Repositories;
using HospitalCore.Application.Common.Interfaces.Security;
using HospitalCore.Application.Common.Interfaces.Storage;
using HospitalCore.Application.Common.Mediator;
using HospitalCore.Application.Features.Submissions.Queries;
using HospitalCore.Application.Features.Submissions.ReviewSubmittedCase;
using HospitalCore.Application.Features.Submissions.SubmitDoctorSegmentation;
using HospitalCore.Domain.Entities;
using Microsoft.AspNetCore.Mvc;

namespace HospitalCore.Api.Endpoints;

public record ReviewSubmissionRequest(string Decision, string? Note);

public class SubmissionEndpoints : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        var casesGroup = app.MapGroup("/api/v1/cases").WithTags("Doctor Segmentations");
        var submissionsGroup = app.MapGroup("/api/v1/submissions").WithTags("Peer Review Submissions");

        // 1. Submit a doctor segmentation (.nii / .nii.gz) for a clinical case
        casesGroup.MapPost("/{caseId:guid}/submissions", async (
            Guid caseId,
            HttpRequest request,
            IMediator mediator,
            HttpContext context) =>
        {
            if (context.User?.Identity?.IsAuthenticated != true)
            {
                return Results.Unauthorized();
            }

            if (!request.HasFormContentType)
            {
                return Results.BadRequest(new { error = "invalid_content_type", message = "Request must be multipart/form-data." });
            }

            var form = await request.ReadFormAsync();
            var segFile = form.Files["segFile"] ?? form.Files.GetFile("segFile") ?? form.Files.FirstOrDefault();
            if (segFile == null || segFile.Length == 0)
            {
                return Results.BadRequest(new { error = "missing_seg_file", message = "Vui lòng chọn hoặc vẽ file phân vùng (.nii hoặc .nii.gz)." });
            }

            var note = form["note"].FirstOrDefault();
            await using var segStream = segFile.OpenReadStream();
            var result = await mediator.Send(new SubmitDoctorSegmentationCommand(
                caseId,
                segStream,
                segFile.FileName,
                note));

            return Results.Created($"/api/v1/submissions/{result.SubmissionId}", result);
        }).DisableAntiforgery().WithMetadata(new RequestSizeLimitAttribute(134_217_728));

        // 2. List all submissions for a clinical case
        casesGroup.MapGet("/{caseId:guid}/submissions", async (
            Guid caseId,
            IMediator mediator,
            HttpContext context) =>
        {
            if (context.User?.Identity?.IsAuthenticated != true)
            {
                return Results.Unauthorized();
            }

            var items = await mediator.Send(new GetCaseSubmissionsQuery(caseId));
            return Results.Ok(new { items });
        });

        // 3. Submitter queue ("My Submitted Segmentations")
        submissionsGroup.MapGet("/mine", async (IMediator mediator, HttpContext context) =>
        {
            if (context.User?.Identity?.IsAuthenticated != true)
            {
                return Results.Unauthorized();
            }

            var items = await mediator.Send(new GetMySubmissionsQuery());
            return Results.Ok(new { items });
        });

        // 4. Reviewer queue ("Assigned Peer Reviews")
        submissionsGroup.MapGet("/pending-reviews", async (
            [FromQuery] bool includeCompleted = false,
            IMediator mediator = null!,
            HttpContext context = null!) =>
        {
            if (context.User?.Identity?.IsAuthenticated != true)
            {
                return Results.Unauthorized();
            }

            var items = await mediator.Send(new GetPendingReviewsQuery(includeCompleted));
            return Results.Ok(new { items });
        });

        // 5. Submit Peer Review decision (ACCEPT or REJECT + mandatory note on REJECT)
        submissionsGroup.MapPost("/{id:guid}/review", async (
            Guid id,
            [FromBody] ReviewSubmissionRequest body,
            IMediator mediator,
            HttpContext context) =>
        {
            if (context.User?.Identity?.IsAuthenticated != true)
            {
                return Results.Unauthorized();
            }

            var result = await mediator.Send(new ReviewSubmittedCaseCommand(id, body.Decision, body.Note));
            return Results.Ok(result);
        });

        // 6. Stream submitted segmentation NIfTI file via BFF (supports CORS & NiiVue viewer preview)
        submissionsGroup.MapGet("/{id:guid}/file", async (
            Guid id,
            ISubmittedCaseRepository submittedRepo,
            ICurrentUserContext currentUser,
            IStorageService storage,
            HttpContext context,
            CancellationToken ct) =>
        {
            if (context.User?.Identity?.IsAuthenticated != true)
            {
                return Results.Unauthorized();
            }

            var submission = await submittedRepo.GetByIdAsync(id, ct)
                ?? throw new NotFoundException(nameof(SubmittedCase), id);

            if (currentUser.HospitalId.HasValue && submission.HospitalId != currentUser.HospitalId.Value)
            {
                return Results.Forbid();
            }

            var stream = await storage.OpenReadStreamAsync(submission.SegFilePath, ct);
            var fileName = Path.GetFileName(submission.SegFilePath);
            if (!fileName.EndsWith(".nii", StringComparison.OrdinalIgnoreCase) &&
                !fileName.EndsWith(".nii.gz", StringComparison.OrdinalIgnoreCase))
            {
                fileName = "submission_seg.nii.gz";
            }

            context.Response.Headers.CacheControl = "private, max-age=300";
            return Results.File(stream, contentType: "application/octet-stream", fileDownloadName: fileName);
        });
    }
}
