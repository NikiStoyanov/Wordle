namespace Wordle.Server.Api.Data;

using Microsoft.EntityFrameworkCore;
using Entities;

public class WordleDbContext : DbContext
{
    public WordleDbContext(DbContextOptions<WordleDbContext> options) : base(options) { }

    public DbSet<Word> Words { get; set; }
    public DbSet<User> Users { get; set; }
    public DbSet<DailyChallenge> DailyChallenges { get; set; }
    public DbSet<UserDailyAttempt> UserDailyAttempts { get; set; }
    public DbSet<UserWordStats> UserWordStats { get; set; }
    public DbSet<PracticeGame> PracticeGames { get; set; }
    public DbSet<MultiplayerMatch> MultiplayerMatches { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<Word>(entity =>
        {
            entity.Property(w => w.Text).IsRequired().HasMaxLength(50);
            entity.Property(w => w.Language).IsRequired().HasMaxLength(10).HasDefaultValue("en");
            entity.Property(w => w.IsAnswerCandidate).HasDefaultValue(true);
            entity.HasIndex(w => new { w.Text, w.Language }).IsUnique();
            entity.HasIndex(w => new { w.Length, w.Language, w.IsActive, w.IsAnswerCandidate });
        });

        modelBuilder.Entity<User>(entity =>
        {
            entity.Property(u => u.Username).IsRequired().HasMaxLength(50);
            entity.Property(u => u.PreferredLanguage).IsRequired().HasMaxLength(10).HasDefaultValue("en");
            entity.Property(u => u.Role)
                .HasConversion<string>()
                .HasMaxLength(20)
                .HasDefaultValue(UserRole.User)
                .IsRequired();
            entity.HasIndex(u => u.Username).IsUnique();
            entity.HasQueryFilter(u => !u.IsDeleted);
        });

        modelBuilder.Entity<DailyChallenge>(entity =>
        {
            entity.Property(d => d.Language).IsRequired().HasMaxLength(10).HasDefaultValue("en");
            entity.HasIndex(d => new { d.Date, d.Length, d.Language }).IsUnique();
            entity.HasOne(d => d.Word)
                .WithMany()
                .HasForeignKey(d => d.WordId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<UserDailyAttempt>(entity =>
        {
            entity.HasIndex(a => new { a.UserId, a.DailyChallengeId }).IsUnique();
            entity.HasQueryFilter(a => !a.User.IsDeleted);
            entity.HasOne(u => u.User)
                .WithMany()
                .HasForeignKey(u => u.UserId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.HasOne(u => u.DailyChallenge)
                .WithMany()
                .HasForeignKey(u => u.DailyChallengeId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<UserWordStats>(entity =>
        {
            entity.Property(s => s.Language).IsRequired().HasMaxLength(10).HasDefaultValue("en");
            entity.HasIndex(s => new { s.UserId, s.WordLength, s.Language }).IsUnique();
            entity.HasQueryFilter(s => !s.User.IsDeleted);
            entity.HasOne(s => s.User)
                .WithMany(u => u.WordStats)
                .HasForeignKey(s => s.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<PracticeGame>(entity =>
        {
            entity.Property(p => p.Language).IsRequired().HasMaxLength(10).HasDefaultValue("en");
            entity.HasIndex(p => p.PublicId).IsUnique();
            entity.HasOne(p => p.User)
                .WithMany()
                .HasForeignKey(p => p.UserId)
                .OnDelete(DeleteBehavior.SetNull);
            entity.HasOne(p => p.Word)
                .WithMany()
                .HasForeignKey(p => p.WordId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<MultiplayerMatch>(entity =>
        {
            entity.Property(m => m.RoomCode).IsRequired().HasMaxLength(12);
            entity.Property(m => m.Language).IsRequired().HasMaxLength(10).HasDefaultValue("en");
            entity.Property(m => m.Status).HasConversion<string>().HasMaxLength(20).IsRequired();
            entity.Property(m => m.RematchRoomCode).HasMaxLength(12);
            entity.HasIndex(m => m.RoomCode).IsUnique();
            entity.HasQueryFilter(m => !m.Host.IsDeleted);
            entity.HasOne(m => m.Host).WithMany().HasForeignKey(m => m.HostId).OnDelete(DeleteBehavior.Restrict);
            entity.HasOne(m => m.Guest).WithMany().HasForeignKey(m => m.GuestId).OnDelete(DeleteBehavior.Restrict);
            entity.HasOne(m => m.Word).WithMany().HasForeignKey(m => m.WordId).OnDelete(DeleteBehavior.Restrict);
        });
    }
}
