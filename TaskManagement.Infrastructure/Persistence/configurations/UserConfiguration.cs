using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TaskManagement.Domain.Entities;

namespace TaskManagement.Infrastructure.Persistence.Configurations;

public sealed class UserConfiguration : IEntityTypeConfiguration<User>
{
    public void Configure(EntityTypeBuilder<User> b)
    {
        b.ToTable("Users");
        b.HasKey(x => x.Id);
        b.Property(x => x.Id).ValueGeneratedNever();

        b.Property(x => x.FullName).IsRequired().HasMaxLength(User.FullNameMaxLength);
        b.Property(x => x.Email).IsRequired().HasMaxLength(User.EmailMaxLength);
        b.Property(x => x.PasswordHash).IsRequired().HasMaxLength(500);
        b.Property(x => x.CreatedAtUtc).IsRequired();

        b.HasIndex(x => x.Email).IsUnique().HasDatabaseName("UX_Users_Email");
    }
}