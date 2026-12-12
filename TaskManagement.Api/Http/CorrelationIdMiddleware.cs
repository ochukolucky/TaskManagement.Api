using Serilog.Context;

namespace TaskManagement.Api.Http;

public sealed class CorrelationIdMiddleware(RequestDelegate next)
{
    public const string HeaderName = "X-Correlation-ID";

    public async Task InvokeAsync(HttpContext context)
    {
        var id = context.Request.Headers[HeaderName].FirstOrDefault();
        if (!IsSafe(id)) id = Guid.NewGuid().ToString("N");

        context.Response.Headers[HeaderName] = id;

        using (LogContext.PushProperty("CorrelationId", id))
            await next(context);
    }

    // Client-supplied value ends up in logs: restrict length and characters (log-injection guard).
    private static bool IsSafe(string? id) =>
        !string.IsNullOrWhiteSpace(id) && id.Length <= 64 &&
        id.All(c => char.IsLetterOrDigit(c) || c is '-' or '_');
}