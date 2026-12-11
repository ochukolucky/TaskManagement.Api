
namespace TaskManagement.Domain.Entities
{
    public class RefreshToken
    {

        private RefreshToken() { }

        public Guid Id { get; private set; }

        public Guid UserId { get; private set; }

        public string TokenHash { get; private set; }

        public DateTimeOffset CreatedAtUtc { get; private set; }

        public DateTimeOffset ExpiresAtUtc { get; private set; }

        public DateTimeOffset RevokedAtUtc { get; private set; }

        public string? RevokedReason { get; private set; }

        public byte[] RowVersion { get; private set; } = Array.Empty<byte>();

      //  public bool IsRevoked => RevokedAtUtc is not null;

        public bool isExpired(DateTimeOffset nowUtc) => ExpiresAtUtc <= nowUtc;

       // public bool isActive //


    }
}
