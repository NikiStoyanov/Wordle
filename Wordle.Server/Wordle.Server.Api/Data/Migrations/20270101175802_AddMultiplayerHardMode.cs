using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Wordle.Server.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddMultiplayerHardMode : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "HardMode",
                table: "MultiplayerMatches",
                type: "bit",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "HardMode",
                table: "MultiplayerMatches");
        }
    }
}
