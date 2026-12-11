using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TaskManagement.Domain.Entities;

namespace TaskManagement.Infrastructure.Persistence.Configurations;

public sealed class TaskItemConfiguration : IEntityTypeConfiguration<TaskItem>
{
    public void Configure(EntityTypeBuilder<TaskItem> b)
    {
        b.ToTable("Tasks");
        b.HasKey(x => x.Id);
        b.Property(x => x.Id).ValueGeneratedNever();

        b.Property(x => x.Title).IsRequired().HasMaxLength(TaskItem.TitleMaxLength);
        b.Property(x => x.Description).HasMaxLength(TaskItem.DescriptionMaxLength);
        b.Property(x => x.DueDateUtc).IsRequired();
        b.Property(x => x.Priority).IsRequired();   // stored as int so ORDER BY Low < Medium < High works in SQL
        b.Property(x => x.Status).IsRequired();
        b.Property(x => x.CreatedAtUtc).IsRequired();
        b.Property(x => x.UpdatedAtUtc).IsRequired();

        b.Property(x => x.RowVersion).IsRowVersion();   // optimistic concurrency token

        b.HasOne<User>()
            .WithMany()
            .HasForeignKey(x => x.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        // Matches the query patterns:
        b.HasIndex(x => new { x.UserId, x.Status, x.DueDateUtc }).HasDatabaseName("IX_Tasks_UserId_Status_DueDateUtc");
        b.HasIndex(x => new { x.UserId, x.DueDateUtc }).HasDatabaseName("IX_Tasks_UserId_DueDateUtc");
    }
}