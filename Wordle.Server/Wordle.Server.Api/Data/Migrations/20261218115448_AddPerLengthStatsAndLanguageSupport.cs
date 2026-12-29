using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Wordle.Server.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddPerLengthStatsAndLanguageSupport : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Words_Length",
                table: "Words");

            migrationBuilder.DropIndex(
                name: "IX_Words_Text",
                table: "Words");

            migrationBuilder.DropIndex(
                name: "IX_UserDailyAttempts_UserId",
                table: "UserDailyAttempts");

            migrationBuilder.DropIndex(
                name: "IX_DailyChallenges_Date_Length",
                table: "DailyChallenges");

            migrationBuilder.AlterColumn<string>(
                name: "Text",
                table: "Words",
                type: "nvarchar(50)",
                maxLength: 50,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(450)");

            migrationBuilder.AddColumn<bool>(
                name: "IsAnswerCandidate",
                table: "Words",
                type: "bit",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<string>(
                name: "Language",
                table: "Words",
                type: "nvarchar(10)",
                maxLength: 10,
                nullable: false,
                defaultValue: "en");

            migrationBuilder.AlterColumn<string>(
                name: "Username",
                table: "Users",
                type: "nvarchar(50)",
                maxLength: 50,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(450)");

            migrationBuilder.AlterColumn<string>(
                name: "PendingEmail",
                table: "Users",
                type: "nvarchar(256)",
                maxLength: 256,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "nvarchar(max)",
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "Email",
                table: "Users",
                type: "nvarchar(256)",
                maxLength: 256,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "nvarchar(max)",
                oldNullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "PasswordResetTokenExpiry",
                table: "Users",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "PasswordResetTokenHash",
                table: "Users",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "PreferredLanguage",
                table: "Users",
                type: "nvarchar(10)",
                maxLength: 10,
                nullable: false,
                defaultValue: "en");

            migrationBuilder.AddColumn<DateTime>(
                name: "UpdatedAtUtc",
                table: "UserDailyAttempts",
                type: "datetime2",
                nullable: false,
                defaultValue: new DateTime(1, 1, 1, 0, 0, 0, 0, DateTimeKind.Unspecified));

            migrationBuilder.AddColumn<string>(
                name: "Language",
                table: "DailyChallenges",
                type: "nvarchar(10)",
                maxLength: 10,
                nullable: false,
                defaultValue: "en");

            migrationBuilder.CreateTable(
                name: "UserWordStats",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    UserId = table.Column<int>(type: "int", nullable: false),
                    WordLength = table.Column<int>(type: "int", nullable: false),
                    Language = table.Column<string>(type: "nvarchar(10)", maxLength: 10, nullable: false, defaultValue: "en"),
                    CurrentStreak = table.Column<int>(type: "int", nullable: false),
                    MaxStreak = table.Column<int>(type: "int", nullable: false),
                    TotalGamesPlayed = table.Column<int>(type: "int", nullable: false),
                    TotalGamesWon = table.Column<int>(type: "int", nullable: false),
                    LastWonDateUtc = table.Column<DateTime>(type: "datetime2", nullable: true),
                    LastPlayedDateUtc = table.Column<DateTime>(type: "datetime2", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_UserWordStats", x => x.Id);
                    table.ForeignKey(
                        name: "FK_UserWordStats_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Words_Length_Language_IsActive_IsAnswerCandidate",
                table: "Words",
                columns: new[] { "Length", "Language", "IsActive", "IsAnswerCandidate" });

            migrationBuilder.CreateIndex(
                name: "IX_Words_Text_Language",
                table: "Words",
                columns: new[] { "Text", "Language" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Users_Email",
                table: "Users",
                column: "Email",
                unique: true,
                filter: "[Email] IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_UserDailyAttempts_UserId_DailyChallengeId",
                table: "UserDailyAttempts",
                columns: new[] { "UserId", "DailyChallengeId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_DailyChallenges_Date_Length_Language",
                table: "DailyChallenges",
                columns: new[] { "Date", "Length", "Language" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_UserWordStats_UserId_WordLength_Language",
                table: "UserWordStats",
                columns: new[] { "UserId", "WordLength", "Language" },
                unique: true);

            migrationBuilder.Sql(@"
                INSERT INTO UserWordStats (UserId, WordLength, Language, CurrentStreak, MaxStreak, TotalGamesPlayed, TotalGamesWon, LastWonDateUtc, LastPlayedDateUtc)
                SELECT
                    u.Id,
                    5,
                    'en',
                    u.CurrentStreak,
                    u.MaxStreak,
                    u.TotalGamesPlayed,
                    u.TotalGamesWon,
                    (SELECT MAX(dc.[Date])
                     FROM UserDailyAttempts uda
                     INNER JOIN DailyChallenges dc ON uda.DailyChallengeId = dc.Id
                     WHERE uda.UserId = u.Id AND uda.IsSolved = 1 AND dc.[Length] = 5),
                    (SELECT MAX(dc.[Date])
                     FROM UserDailyAttempts uda
                     INNER JOIN DailyChallenges dc ON uda.DailyChallengeId = dc.Id
                     WHERE uda.UserId = u.Id AND dc.[Length] = 5)
                FROM Users u
                WHERE u.TotalGamesPlayed > 0 OR u.MaxStreak > 0 OR u.CurrentStreak > 0;
            ");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "UserWordStats");

            migrationBuilder.DropIndex(
                name: "IX_Words_Length_Language_IsActive_IsAnswerCandidate",
                table: "Words");

            migrationBuilder.DropIndex(
                name: "IX_Words_Text_Language",
                table: "Words");

            migrationBuilder.DropIndex(
                name: "IX_Users_Email",
                table: "Users");

            migrationBuilder.DropIndex(
                name: "IX_UserDailyAttempts_UserId_DailyChallengeId",
                table: "UserDailyAttempts");

            migrationBuilder.DropIndex(
                name: "IX_DailyChallenges_Date_Length_Language",
                table: "DailyChallenges");

            migrationBuilder.DropColumn(
                name: "IsAnswerCandidate",
                table: "Words");

            migrationBuilder.DropColumn(
                name: "Language",
                table: "Words");

            migrationBuilder.DropColumn(
                name: "PasswordResetTokenExpiry",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "PasswordResetTokenHash",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "PreferredLanguage",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "UpdatedAtUtc",
                table: "UserDailyAttempts");

            migrationBuilder.DropColumn(
                name: "Language",
                table: "DailyChallenges");

            migrationBuilder.AlterColumn<string>(
                name: "Text",
                table: "Words",
                type: "nvarchar(450)",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(50)",
                oldMaxLength: 50);

            migrationBuilder.AlterColumn<string>(
                name: "Username",
                table: "Users",
                type: "nvarchar(450)",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(50)",
                oldMaxLength: 50);

            migrationBuilder.AlterColumn<string>(
                name: "PendingEmail",
                table: "Users",
                type: "nvarchar(max)",
                nullable: true,
                oldClrType: typeof(string),
                oldType: "nvarchar(256)",
                oldMaxLength: 256,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "Email",
                table: "Users",
                type: "nvarchar(max)",
                nullable: true,
                oldClrType: typeof(string),
                oldType: "nvarchar(256)",
                oldMaxLength: 256,
                oldNullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Words_Length",
                table: "Words",
                column: "Length");

            migrationBuilder.CreateIndex(
                name: "IX_Words_Text",
                table: "Words",
                column: "Text",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_UserDailyAttempts_UserId",
                table: "UserDailyAttempts",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_DailyChallenges_Date_Length",
                table: "DailyChallenges",
                columns: new[] { "Date", "Length" },
                unique: true);
        }
    }
}
