using HospitalCore.Application.Common.Mediator;
using HospitalCore.Application.Features.Hospitals.ActivateHospital;
using HospitalCore.Application.Features.Hospitals.GetHospitals;
using HospitalCore.Application.Features.Hospitals.GetMyHospitalAdminDashboard;
using HospitalCore.Application.Features.Hospitals.RegisterHospital;
using Microsoft.AspNetCore.Mvc;

namespace HospitalCore.Api.Endpoints;

public class HospitalEndpoints : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/hospitals").WithTags("Hospitals");

        group.MapGet("/", async (IMediator mediator) =>
        {
            var hospitals = await mediator.Send(new GetHospitalsQuery());
            return Results.Ok(hospitals);
        });

        group.MapPost("/", async ([FromBody] RegisterHospitalCommand command, IMediator mediator) =>
        {
            var hospitalId = await mediator.Send(command);
            return Results.Created($"/api/v1/hospitals/{hospitalId}", new { id = hospitalId });
        });

        group.MapGet("/my", async (IMediator mediator, HttpContext context) =>
        {
            if (context.User?.Identity?.IsAuthenticated != true)
            {
                return Results.Unauthorized();
            }

            var dashboard = await mediator.Send(new GetMyHospitalAdminDashboardQuery());
            return Results.Ok(dashboard);
        });

        group.MapPost("/my/activate", async (IMediator mediator, HttpContext context) =>
        {
            if (context.User?.Identity?.IsAuthenticated != true)
            {
                return Results.Unauthorized();
            }

            var result = await mediator.Send(new ActivateHospitalCommand());
            return Results.Ok(result);
        });
    }
}
