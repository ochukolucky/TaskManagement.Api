using System.Text.Json;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using TaskManagement.Application.Common;
using TaskManagement.Domain.Exceptions;

namespace TaskManagement.Api.Http;

public sealed class GlobalExceptionHandler(IProblemDetailsService problemDetailsService, ILogger<GlobalExceptionHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext context, Exception exception, CancellationToken ct)
    {
        // Client disconnected: nothing to write, not an error.
        if (exception is OperationCanceledException && context.RequestAborted.IsCancellationRequested)
        {
            context.Response.StatusCode = 499;
            return true;
        }

        var (status, title, detail, errors) = Map(exception);

        if (status >= 500)
            logger.LogError(exception, "Unhandled exception. TraceId: {TraceId}", context.TraceIdentifier);
        else
            logger.LogInformation("Handled {ExceptionType} → {Status}: {Message}",
                exception.GetType().Name, status, exception.Message);

        ProblemDetails problem = errors is null
            ? new ProblemDetails()
            : new ValidationProblemDetails(errors);

        problem.Status = status;
        problem.Title = title;
        problem.Detail = detail;

        context.Response.StatusCode = status;

        return await problemDetailsService.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = context,
            ProblemDetails = problem,
            Exception = exception
        });
    }

    private static (int Status, string Title, string Detail, IDictionary<string, string[]>? Errors) Map(Exception ex) =>
        ex switch
        {
            FluentValidation.ValidationException fv => (
                StatusCodes.Status400BadRequest, "Validation failed", "One or more validation errors occurred.",
                fv.Errors
                    .GroupBy(e => ToCamel(e.PropertyName))
                    .ToDictionary(g => g.Key, g => g.Select(e => e.ErrorMessage).Distinct().ToArray())),

            DomainValidationException dv => (
                StatusCodes.Status400BadRequest, "Validation failed", "One or more validation errors occurred.",
                dv.Errors.ToDictionary(kv => ToCamel(kv.Key), kv => kv.Value)),

            BadHttpRequestException => (
                StatusCodes.Status400BadRequest, "Bad request", "The request could not be processed.", null),

            AuthenticationFailedException => (
                StatusCodes.Status401Unauthorized, "Authentication failed", ex.Message, null),

            NotFoundException => (
                StatusCodes.Status404NotFound, "Resource not found", ex.Message, null),

            ConcurrencyConflictException => (
                StatusCodes.Status409Conflict, "Concurrency conflict", ex.Message, null),

            ConflictException => (
                StatusCodes.Status409Conflict, "Conflict", ex.Message, null),

            // Never leak internals: generic message, details go to the log only.
            _ => (StatusCodes.Status500InternalServerError, "Server error", "An unexpected error occurred.", null)
        };

    private static string ToCamel(string name) => string.IsNullOrEmpty(name) ? "general" : JsonNamingPolicy.CamelCase.ConvertName(name);
}