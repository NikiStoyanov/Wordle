using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Wordle.Server.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddMultiplayerSupport : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_MultiplayerMatches_Words_WordId",
                table: "MultiplayerMatches");

            migrationBuilder.DropIndex(
                name: "IX_MultiplayerMatches_RoomCode",
                table: "MultiplayerMatches");

            migrationBuilder.AlterColumn<string>(
                name: "Status",
                table: "MultiplayerMatches",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(max)");

            migrationBuilder.AlterColumn<string>(
                name: "RoomCode",
                table: "MultiplayerMatches",
                type: "nvarchar(12)",
                maxLength: 12,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(450)");

            migrationBuilder.AddColumn<DateTime>(
                name: "FinishedAtUtc",
                table: "MultiplayerMatches",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "GuestAttemptsCount",
                table: "MultiplayerMatches",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<string>(
                name: "GuestGuessesState",
                table: "MultiplayerMatches",
                type: "nvarchar(max)",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<bool>(
                name: "GuestSolved",
                table: "MultiplayerMatches",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<int>(
                name: "HostAttemptsCount",
                table: "MultiplayerMatches",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<string>(
                name: "HostGuessesState",
                table: "MultiplayerMatches",
                type: "nvarchar(max)",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<bool>(
                name: "HostSolved",
                table: "MultiplayerMatches",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "Language",
                table: "MultiplayerMatches",
                type: "nvarchar(10)",
                maxLength: 10,
                nullable: false,
                defaultValue: "en");

            migrationBuilder.AddColumn<string>(
                name: "RematchRoomCode",
                table: "MultiplayerMatches",
                type: "nvarchar(12)",
                maxLength: 12,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "StartedAtUtc",
                table: "MultiplayerMatches",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "WordLength",
                table: "MultiplayerMatches",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.CreateIndex(
                name: "IX_MultiplayerMatches_RoomCode",
                table: "MultiplayerMatches",
                column: "RoomCode",
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_MultiplayerMatches_Words_WordId",
                table: "MultiplayerMatches",
                column: "WordId",
                principalTable: "Words",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_MultiplayerMatches_Words_WordId",
                table: "MultiplayerMatches");

            migrationBuilder.DropIndex(
                name: "IX_MultiplayerMatches_RoomCode",
                table: "MultiplayerMatches");

            migrationBuilder.DropColumn(
                name: "FinishedAtUtc",
                table: "MultiplayerMatches");

            migrationBuilder.DropColumn(
                name: "GuestAttemptsCount",
                table: "MultiplayerMatches");

            migrationBuilder.DropColumn(
                name: "GuestGuessesState",
                table: "MultiplayerMatches");

            migrationBuilder.DropColumn(
                name: "GuestSolved",
                table: "MultiplayerMatches");

            migrationBuilder.DropColumn(
                name: "HostAttemptsCount",
                table: "MultiplayerMatches");

            migrationBuilder.DropColumn(
                name: "HostGuessesState",
                table: "MultiplayerMatches");

            migrationBuilder.DropColumn(
                name: "HostSolved",
                table: "MultiplayerMatches");

            migrationBuilder.DropColumn(
                name: "Language",
                table: "MultiplayerMatches");

            migrationBuilder.DropColumn(
                name: "RematchRoomCode",
                table: "MultiplayerMatches");

            migrationBuilder.DropColumn(
                name: "StartedAtUtc",
                table: "MultiplayerMatches");

            migrationBuilder.DropColumn(
                name: "WordLength",
                table: "MultiplayerMatches");

            migrationBuilder.AlterColumn<string>(
                name: "Status",
                table: "MultiplayerMatches",
                type: "nvarchar(max)",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(20)",
                oldMaxLength: 20);

            migrationBuilder.AlterColumn<string>(
                name: "RoomCode",
                table: "MultiplayerMatches",
                type: "nvarchar(450)",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(12)",
                oldMaxLength: 12);

            migrationBuilder.CreateIndex(
                name: "IX_MultiplayerMatches_RoomCode",
                table: "MultiplayerMatches",
                column: "RoomCode");

            migrationBuilder.AddForeignKey(
                name: "FK_MultiplayerMatches_Words_WordId",
                table: "MultiplayerMatches",
                column: "WordId",
                principalTable: "Words",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }
    }
}
