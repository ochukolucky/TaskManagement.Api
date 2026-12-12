using TaskManagement.Application.Abstractions;
using TaskManagement.Application.Common;

namespace TaskManagement.Api.Http;

public sealed class CurrentUser(IHttpContextAccessor accessor) : ICurrentUser
{
    public Guid UserId
    {
        get
        {
            // "sub" comes from the validated token. MapInboundClaims is off, so the claim name is not rewritten.
            var sub = accessor.HttpContext?.User.FindFirst("sub")?.Value;
            return Guid.TryParse(sub, out var id)
                ? id
                : throw new AuthenticationFailedException("User is not authenticated.");
        }
    }
}