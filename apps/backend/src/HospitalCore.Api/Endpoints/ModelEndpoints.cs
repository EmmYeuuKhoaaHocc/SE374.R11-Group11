using HospitalCore.Application.Common.Mediator;
using HospitalCore.Application.Features.Models;
using Microsoft.AspNetCore.Mvc;

namespace HospitalCore.Api.Endpoints;

public record TriggerTrainingRequest(bool Force = false);

public class ModelEndpoints : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/models").WithTags("AI Models & Continual Learning");

        group.MapGet("/", async (IMediator mediator, HttpContext context) =>
        {
            if (context.User?.Identity?.IsAuthenticated != true)
            {
                return Results.Unauthorized();
            }

            var overview = await mediator.Send(new GetModelVersionsQuery());
            return Results.Ok(overview);
        });

        group.MapPost("/trigger-training", async (
            [FromBody] TriggerTrainingRequest? body,
            IMediator mediator,
            HttpContext context) =>
        {
            if (context.User?.Identity?.IsAuthenticated != true)
            {
                return Results.Unauthorized();
            }

            var result = await mediator.Send(new TriggerTrainingCommand(body?.Force ?? false));
            return Results.Accepted($"/api/v1/models", result);
        });
    }
}
