using System.Net;
using System.Text.Json;
using HospitalCore.Application.Common.Exceptions;
using HospitalCore.Domain.Exceptions;
using Microsoft.AspNetCore.Mvc;

namespace HospitalCore.Api.Middleware;

public class GlobalExceptionHandlingMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<GlobalExceptionHandlingMiddleware> _logger;

    public GlobalExceptionHandlingMiddleware(RequestDelegate next, ILogger<GlobalExceptionHandlingMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (Exception ex)
        {
            await HandleExceptionAsync(context, ex);
        }
    }

    private async Task HandleExceptionAsync(HttpContext context, Exception exception)
    {
        if (exception is OperationCanceledException || context.RequestAborted.IsCancellationRequested)
        {
            _logger.LogInformation("Request was canceled by the client.");
            return;
        }

        if (context.Response.HasStarted)
        {
            _logger.LogWarning("Response has already started, cannot write error response for: {Message}", exception.Message);
            return;
        }

        context.Response.ContentType = "application/problem+json";

        var (statusCode, problemDetails) = exception switch
        {
            ApplicationValidationException valEx => (
                HttpStatusCode.BadRequest,
                new ProblemDetails
                {
                    Status = (int)HttpStatusCode.BadRequest,
                    Title = "Validation Failure",
                    Detail = valEx.Message,
                    Extensions = { ["errors"] = valEx.Errors }
                }),

            PermissionDeniedException permEx => (
                HttpStatusCode.Forbidden,
                new ProblemDetails
                {
                    Status = (int)HttpStatusCode.Forbidden,
                    Title = "Permission Denied",
                    Detail = permEx.Message,
                    Extensions = { ["code"] = permEx.Code }
                }),

            UnauthorizedAccessException unauthEx => (
                HttpStatusCode.Forbidden,
                new ProblemDetails
                {
                    Status = (int)HttpStatusCode.Forbidden,
                    Title = "Access Forbidden",
                    Detail = unauthEx.Message
                }),

            HospitalNotActiveException hospEx => (
                HttpStatusCode.PreconditionFailed,
                new ProblemDetails
                {
                    Status = (int)HttpStatusCode.PreconditionFailed,
                    Title = "Hospital Not Active",
                    Detail = hospEx.Message,
                    Extensions =
                    {
                        ["code"] = "HOSPITAL_NOT_ONBOARDED",
                        ["ma_cskcb"] = hospEx.MaCskcb
                    }
                }),

            DomainValidationException domEx => (
                HttpStatusCode.UnprocessableEntity,
                new ProblemDetails
                {
                    Status = (int)HttpStatusCode.UnprocessableEntity,
                    Title = "Domain Invariant Violation",
                    Detail = domEx.Message
                }),

            NotFoundException notFoundEx => (
                HttpStatusCode.NotFound,
                new ProblemDetails
                {
                    Status = (int)HttpStatusCode.NotFound,
                    Title = "Resource Not Found",
                    Detail = notFoundEx.Message
                }),

            _ => (
                HttpStatusCode.InternalServerError,
                new ProblemDetails
                {
                    Status = (int)HttpStatusCode.InternalServerError,
                    Title = "Internal Server Error",
                    Detail = "An unexpected error occurred while processing the request."
                })
        };

        if (statusCode == HttpStatusCode.InternalServerError)
        {
            _logger.LogError(exception, "Unhandled exception occurred: {Message}", exception.Message);
        }
        else
        {
            _logger.LogWarning("Handled {StatusCode} ({Title}): {Message}", (int)statusCode, problemDetails.Title, exception.Message);
        }

        context.Response.StatusCode = (int)statusCode;
        var json = JsonSerializer.Serialize(problemDetails);
        await context.Response.WriteAsync(json);
    }
}

